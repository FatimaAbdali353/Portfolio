import {
  approveAuthorization,
  checkAuthorizeRequest,
  createMcpApp,
  denyAuthorization,
  problemsWith,
  redirectHost,
} from '@portfolio/mcp-server';
import type { OAuthStore, ProposalStore } from '@portfolio/mcp-server';
import type { ContentEntry, HealthResponse, NotificationKind } from '@portfolio/types';
import {
  DEPLOYMENT_ENVIRONMENTS,
  ROLLBACK_CONFIRMATION,
  pageViewSchema,
  contentTypeSchema,
  draftShape,
  entryState,
  publishSchemas,
} from '@portfolio/types';
import { findMissingTranslations } from '@portfolio/utils';
import { swaggerUI } from '@hono/swagger-ui';
import type { Context, MiddlewareHandler } from 'hono';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import { z } from 'zod';
import type { Auth } from './auth';
import type { Env } from './env';
import { ConflictError, NotFoundError, errorBody, fail } from './errors';
import { buildOpenApiSpec } from './openapi';
import { rateLimit } from './rate-limit';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { loadPublicMedia } from './media';
import type { AnalyticsStore } from './analytics';
import { looksLikeBot, normalizePath, referrerHostOf } from './analytics';
import type { DeploymentStore } from './deployments-store';
import type { OpsStore } from './ops-store';
import type { StorageAdapter } from './storage';
import type { ContentStore } from './store';
import type { UploadStore } from './upload-store';
import { uploadRoutes } from './uploads-routes';
import type { VercelClient } from './vercel';
import { VercelError, environmentOf, parseWebhookEvent } from './vercel';

export interface Deps {
  env: Env;
  store: ContentStore;
  auth: Auth;
  uploads: UploadStore;
  storage: StorageAdapter;
  ops: OpsStore;
  /** Sign-in storage for AI assistants (MCP). */
  oauth: OAuthStore;
  /** Changes the AI assistant suggested, waiting for the owner. */
  proposals: ProposalStore;
  /** Anonymous page-view counting. */
  analytics: AnalyticsStore;
  deployments: DeploymentStore;
  /** The Vercel connection, or null while it is not set up (deployment features then answer 503). */
  vercel: VercelClient | null;
  /** Injectable clock (tests). */
  now?: () => Date;
}

const idSchema = z.uuid();
const dataSchema = z.record(z.string(), z.unknown());
const updatePasswordSchema = z.object({
  accessToken: z.string().min(1).max(4096),
  password: z.string().min(12).max(128),
});
const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});
const resetSchema = z.object({ email: z.email().max(254) });
// Website error reports: technical details only. `.strict()` rejects any extra field, so nothing personal can ride along.
const errorReportSchema = z
  .object({
    message: z.string().min(1).max(500),
    stack: z.string().max(4000).optional(),
    page: z.string().max(200).optional(),
  })
  .strict();

async function readJson<T extends z.ZodType>(
  c: Context,
  schema: T,
): Promise<z.infer<T> | Response> {
  const body: unknown = await c.req.json().catch(() => undefined);
  const parsed = schema.safeParse(body);
  return parsed.success
    ? parsed.data
    : fail(c, 400, 'invalid_request', 'Request body is invalid', z.flattenError(parsed.error));
}

function presentAdmin(entry: ContentEntry) {
  return {
    ...entry,
    state: entryState(entry),
    missingTranslations: findMissingTranslations(entry.draft ?? entry.published),
  };
}

function labelOf(entry: ContentEntry): string {
  const data = entry.published ?? entry.draft ?? {};
  const text = (v: unknown): string | undefined =>
    typeof v === 'object' && v !== null && 'en' in v && typeof v.en === 'string' && v.en !== ''
      ? v.en
      : undefined;
  const name = ['title', 'name', 'institution', 'organization']
    .map((k) => text(data[k]))
    .find(Boolean);
  return name ?? (typeof data.key === 'string' ? data.key : entry.type.replace('_', ' '));
}

/** Fields that were removed from the site but may still be stored in old items; they are never sent to visitors. */
function withoutRetiredFields(
  data: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!data || !('liveDemoUrl' in data)) return data;
  const rest = { ...data };
  delete rest['liveDemoUrl'];
  return rest;
}

export function createApp({
  env,
  store,
  auth,
  uploads,
  storage,
  ops,
  oauth,
  proposals,
  analytics,
  deployments,
  vercel,
  now = () => new Date(),
}: Deps) {
  const app = new Hono();

  /** A failed notification must never break the action that triggered it. */
  const notify = async (kind: NotificationKind, title: string, body?: string) => {
    try {
      await ops.createNotification({ kind, title, ...(body === undefined ? {} : { body }) });
    } catch (error) {
      console.error(
        'Could not create notification:',
        error instanceof Error ? error.message : error,
      );
    }
  };

  // Every answer of the API is data, never a page: it may not load or run anything, and may not be shown in a frame.
  // (The documentation page at /api/docs is the exception: it needs to load its viewer.)
  const dataHeaders = secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
    },
    xFrameOptions: 'DENY',
    permissionsPolicy: { camera: [], microphone: [], geolocation: [], payment: [] },
  });
  const docsHeaders = secureHeaders();
  const headersFor: MiddlewareHandler = (c, next) =>
    c.req.path.startsWith('/api/docs') ? docsHeaders(c, next) : dataHeaders(c, next);
  app.use('*', headersFor);
  // Explicit allow-list only; never a wildcard.
  app.use(
    '/api/*',
    cors({
      origin: env.corsOrigins,
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
    }),
  );
  app.use(
    '/api/*',
    bodyLimit({
      maxSize: 1024 * 1024,
      onError: (c) => fail(c, 413, 'payload_too_large', 'Request body is too large'),
    }),
  );

  app.onError((err, c) => {
    if (err instanceof NotFoundError) return fail(c, 404, 'not_found', 'Item not found');
    if (err instanceof ConflictError) return fail(c, 409, 'conflict', err.message);
    console.error('Unhandled error:', err.message);
    return fail(c, 500, 'internal_error', 'Something went wrong');
  });
  app.notFound((c) => fail(c, 404, 'not_found', 'Route not found'));

  // ---- public ----------------------------------------------------------------------------
  app.get('/api/health', (c) => {
    const body: HealthResponse = { status: 'ok', env: env.appEnv, time: new Date().toISOString() };
    return c.json(body);
  });
  app.get('/api/openapi.json', (c) => c.json(buildOpenApiSpec()));
  app.get('/api/docs', swaggerUI({ url: '/api/openapi.json' }));

  app.get('/api/content/:type', async (c) => {
    const type = contentTypeSchema.safeParse(c.req.param('type'));
    if (!type.success) return fail(c, 400, 'invalid_request', 'Unknown content type');
    const entries = await store.listPublished(type.data);
    const media = await loadPublicMedia(uploads, storage, entries);
    c.header('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    return c.json({
      items: entries.map((e) => ({
        id: e.id,
        sortOrder: e.sortOrder,
        data: withoutRetiredFields(e.published),
        media: media.get(e.id) ?? [],
      })),
    });
  });

  // Unexpected website errors (spec 14.2). Public, tightly limited, separate from visitor analytics.
  app.post('/api/errors', rateLimit('errors', 10, 60_000), async (c) => {
    const body = await readJson(c, errorReportSchema);
    if (body instanceof Response) return body;
    await ops.logError({
      message: body.message,
      ...(body.stack === undefined ? {} : { stack: body.stack }),
      // Keep only the path: query strings and fragments can carry personal data.
      ...(body.page === undefined ? {} : { page: body.page.split(/[?#]/)[0] ?? '' }),
    });
    return c.json({ accepted: true }, 202);
  });

  // Anonymous page-view counting (spec: privacy first). Public and tightly limited. It never stores an IP address,
  // a cookie or any visitor id, honours Do Not Track and Global Privacy Control, and ignores obvious robots.
  // The answer is always the same 204, so it reveals nothing about what was counted.
  const ownHosts = env.corsOrigins.flatMap((origin) => {
    try {
      return [new URL(origin).hostname.toLowerCase().replace(/^www\./, '')];
    } catch {
      return [];
    }
  });
  app.post('/api/analytics/pageview', rateLimit('pageview', 120, 60_000), async (c) => {
    const body = await readJson(c, pageViewSchema);
    if (body instanceof Response) return body;
    const optedOut = c.req.header('dnt') === '1' || c.req.header('sec-gpc') === '1';
    if (!optedOut && !looksLikeBot(c.req.header('user-agent'))) {
      try {
        await analytics.record(
          {
            path: normalizePath(body.path),
            locale: body.locale,
            device: body.device,
            referrerHost: referrerHostOf(body.referrer, ownHosts),
          },
          now(),
        );
      } catch (error) {
        console.error(
          'Could not record a page view:',
          error instanceof Error ? error.message : error,
        );
      }
    }
    return c.body(null, 204);
  });

  // Vercel tells us when a deployment starts, succeeds or fails. Public, but only accepted with a valid signature.
  app.post('/api/webhooks/vercel', rateLimit('vercel-webhook', 60, 60_000), async (c) => {
    const secret = env.vercelWebhookSecret;
    if (!secret) return fail(c, 503, 'webhook_disabled', 'The Vercel webhook is not set up yet');
    const raw = await c.req.text();
    const expected = createHmac('sha1', secret).update(raw).digest('hex');
    const given = c.req.header('x-vercel-signature') ?? '';
    const same =
      given.length === expected.length &&
      timingSafeEqual(Buffer.from(given), Buffer.from(expected));
    if (!same) return fail(c, 401, 'unauthorized', 'Invalid signature');
    const event = parseWebhookEvent(raw);
    if (!event) return c.json({ ignored: true }, 202);
    await deployments.upsertMany([event.record]);
    if (event.notice) await notify('deployment', event.notice.title, event.notice.body);
    return c.json({ accepted: true }, 202);
  });

  // ---- auth ------------------------------------------------------------------------------
  app.post('/api/auth/login', rateLimit('login', 5, 60_000), async (c) => {
    const body = await readJson(c, loginSchema);
    if (body instanceof Response) return body;
    const session =
      env.adminEmail === body.email.toLowerCase()
        ? await auth.login(body.email, body.password)
        : null;
    // Same answer for "wrong email" and "wrong password".
    if (!session) return fail(c, 401, 'invalid_credentials', 'Incorrect email or password');
    c.header('Cache-Control', 'no-store');
    return c.json(session);
  });

  app.post('/api/auth/reset-password', rateLimit('reset', 3, 60_000), async (c) => {
    const body = await readJson(c, resetSchema);
    if (body instanceof Response) return body;
    if (env.adminEmail === body.email.toLowerCase()) await auth.sendPasswordReset(body.email);
    // Always 202 so the endpoint cannot be used to discover which emails exist.
    return c.json(
      { message: 'If that email belongs to the administrator, a reset link has been sent.' },
      202,
    );
  });

  // New password after the reset email. Public but tight: it needs a valid recovery token for the administrator.
  app.post('/api/auth/update-password', rateLimit('update-password', 5, 60_000), async (c) => {
    const body = await readJson(c, updatePasswordSchema);
    if (body instanceof Response) return body;
    const email = await auth.verify(body.accessToken);
    if (!email || email !== env.adminEmail)
      return fail(c, 401, 'invalid_token', 'This reset link is invalid or has expired');
    if (!(await auth.updatePassword(body.accessToken, body.password)))
      return fail(
        c,
        422,
        'password_refused',
        'The password could not be set. Try a longer or less common password.',
      );
    await notify('system', 'The administrator password was changed');
    c.header('Cache-Control', 'no-store');
    return c.json({ message: 'Password updated. You can sign in now.' });
  });

  // ---- admin (single administrator) ------------------------------------------------------
  const admin = new Hono();
  const requireAdmin: MiddlewareHandler = async (c, next) => {
    const header = c.req.header('Authorization');
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) return fail(c, 401, 'unauthorized', 'Sign in required');
    const email = await auth.verify(token);
    if (!email) return fail(c, 401, 'unauthorized', 'Session is invalid or expired');
    if (email !== env.adminEmail)
      return fail(c, 403, 'forbidden', 'This account is not the administrator');
    c.header('Cache-Control', 'no-store');
    await next();
  };
  // Only real admin routes are protected, so unknown URLs still answer 404.
  const limiter = rateLimit('admin', 120, 60_000);
  for (const path of [
    '/auth/me',
    '/auth/logout',
    '/drafts',
    '/drafts/*',
    '/publish/*',
    '/history',
    '/history/*',
    '/trash',
    '/trash/*',
    '/uploads',
    '/uploads/*',
    '/notifications',
    '/notifications/*',
    '/reorder',
    '/errors',
    '/deployments',
    '/deployments/*',
    '/oauth/*',
    '/proposals',
    '/proposals/*',
    '/analytics',
  ]) {
    admin.use(path, limiter, requireAdmin);
  }
  admin.route('/uploads', uploadRoutes({ uploads, storage, store, notify }));

  admin.get('/auth/me', (c) => c.json({ email: env.adminEmail }));

  // Real sign-out: the session is ended on the server, so a copied token stops working immediately.
  admin.post('/auth/logout', async (c) => {
    const token = c.req.header('Authorization')?.slice(7) ?? '';
    return (await auth.signOut(token))
      ? c.body(null, 204)
      : fail(c, 502, 'signout_failed', 'The session could not be ended on the server');
  });

  admin.get('/drafts', async (c) => {
    const rawType = c.req.query('type');
    const type = rawType === undefined ? undefined : contentTypeSchema.safeParse(rawType);
    if (type && !type.success) return fail(c, 400, 'invalid_request', 'Unknown content type');
    const entries = await store.list(type?.data);
    return c.json({ items: entries.map(presentAdmin) });
  });

  admin.post('/drafts', async (c) => {
    const body = await readJson(c, z.object({ type: contentTypeSchema, data: dataSchema }));
    if (body instanceof Response) return body;
    const check = draftShape(body.type).safeParse(body.data);
    if (!check.success)
      return fail(
        c,
        422,
        'validation_failed',
        'Draft has invalid fields',
        z.flattenError(check.error),
      );
    return c.json(
      presentAdmin(
        await store.saveDraft(null, body.type, check.data as Record<string, unknown>, 'dashboard'),
      ),
      201,
    );
  });

  admin.put('/drafts/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const body = await readJson(c, z.object({ data: dataSchema }));
    if (body instanceof Response) return body;
    const entry = await store.get(id.data);
    if (!entry || entry.deletedAt) throw new NotFoundError();
    const check = draftShape(entry.type).safeParse(body.data);
    if (!check.success)
      return fail(
        c,
        422,
        'validation_failed',
        'Draft has invalid fields',
        z.flattenError(check.error),
      );
    return c.json(
      presentAdmin(
        await store.saveDraft(
          id.data,
          entry.type,
          check.data as Record<string, unknown>,
          'dashboard',
        ),
      ),
    );
  });

  admin.delete('/drafts/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    return c.json(presentAdmin(await store.setTrashed(id.data, true, 'dashboard')));
  });

  admin.post('/publish/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const entry = await store.get(id.data);
    if (!entry || entry.deletedAt) throw new NotFoundError();
    if (!entry.draft)
      return fail(c, 409, 'nothing_to_publish', 'This item has no draft to publish');
    // Spec 10.3 / 15.5: required fields and links must be valid BEFORE anything goes public.
    const rules: z.ZodType = publishSchemas[entry.type];
    const check = rules.safeParse(entry.draft);
    if (!check.success) {
      return fail(
        c,
        422,
        'validation_failed',
        'Fix these problems before publishing',
        z.flattenError(check.error),
      );
    }
    const published = await store.publish(id.data, 'dashboard');
    await notify('draft', `Published ${entry.type.replace('_', ' ')}: ${labelOf(published)}`);
    return c.json(presentAdmin(published));
  });

  // Puts the items of one section in the order given (the website follows this order).
  admin.post('/reorder', async (c) => {
    const body = await readJson(c, z.object({ ids: z.array(idSchema).min(1).max(200) }));
    if (body instanceof Response) return body;
    if (new Set(body.ids).size !== body.ids.length)
      return fail(c, 400, 'invalid_request', 'Each item can appear only once');
    const entries = await Promise.all(body.ids.map((id) => store.get(id)));
    const found = entries.filter((e): e is ContentEntry => e !== null && e.deletedAt === null);
    if (found.length !== body.ids.length) throw new NotFoundError();
    if (new Set(found.map((e) => e.type)).size !== 1)
      return fail(c, 422, 'invalid_request', 'Only items of the same kind can be put in order');
    await store.reorder(body.ids);
    return c.json({ ok: true });
  });

  // Errors reported by the website (technical details only), for the administrator to look at.
  admin.get('/errors', async (c) => {
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(200)
      .default(50)
      .safeParse(c.req.query('limit') ?? undefined);
    if (!limit.success) return fail(c, 400, 'invalid_request', 'Invalid limit');
    return c.json({ items: await ops.listErrors(limit.data) });
  });
  admin.delete('/errors', async (c) => {
    await ops.clearErrors();
    return c.body(null, 204);
  });

  // ---- AI assistant (MCP): the owner's side ---------------------------------------------------
  const authorizeBody = z.object({
    client_id: z.string().min(1).max(100),
    redirect_uri: z.string().min(1).max(2000),
    code_challenge: z.string().min(1).max(200),
    scope: z.string().max(200).optional(),
    state: z.string().max(500).optional(),
    approve: z.boolean(),
  });

  admin.get('/oauth/clients/:id', async (c) => {
    const client = await oauth.getClient(c.req.param('id'));
    if (!client) throw new NotFoundError();
    return c.json({
      clientId: client.clientId,
      clientName: client.clientName,
      redirectHosts: client.redirectUris.map(redirectHost),
    });
  });

  // The owner approves or denies a new AI application. Returns where to send the browser next.
  admin.post('/oauth/authorize', async (c) => {
    const body = await readJson(c, authorizeBody);
    if (body instanceof Response) return body;
    const check = await checkAuthorizeRequest(
      { oauth },
      {
        client_id: body.client_id,
        redirect_uri: body.redirect_uri,
        code_challenge: body.code_challenge,
        code_challenge_method: 'S256',
        response_type: 'code',
        ...(body.scope === undefined ? {} : { scope: body.scope }),
        ...(body.state === undefined ? {} : { state: body.state }),
      },
    );
    if (!check.ok) return fail(c, 400, 'invalid_request', check.error);
    if (!body.approve) return c.json({ redirectTo: denyAuthorization(check.params) });
    const redirectTo = await approveAuthorization({ oauth, now }, check.params);
    await notify('mcp', `Connected an AI application: ${check.client.clientName}`);
    return c.json({ redirectTo });
  });

  admin.get('/oauth/connections', async (c) => c.json({ items: await oauth.listConnections() }));

  admin.delete('/oauth/connections/:id', async (c) => {
    const id = c.req.param('id');
    if (!(await oauth.deleteClient(id))) throw new NotFoundError();
    await notify('mcp', 'Disconnected an AI application');
    return c.body(null, 204);
  });

  admin.get('/proposals', async (c) => {
    const decision = z
      .enum(['pending', 'approved', 'rejected'])
      .optional()
      .safeParse(c.req.query('decision') ?? undefined);
    if (!decision.success) return fail(c, 400, 'invalid_request', 'Unknown decision');
    return c.json({ items: await proposals.list(50, decision.data) });
  });

  // Approving saves the suggested changes as DRAFTS (never published). The owner publishes them as usual.
  admin.post('/proposals/:id/approve', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const proposal = await proposals.get(id.data);
    if (!proposal) throw new NotFoundError();
    if (proposal.decision !== 'pending')
      return fail(c, 409, 'conflict', 'This suggestion was already decided');
    const problems: string[] = [];
    for (const [index, change] of proposal.changes.entries()) {
      for (const problem of await problemsWith(change, { content: store }))
        problems.push(`Change ${String(index + 1)}: ${problem}`);
    }
    if (problems.length > 0)
      return fail(
        c,
        422,
        'validation_failed',
        'Some changes can no longer be applied. Reject this suggestion instead.',
        { problems },
      );
    const applied: { action: string; type: string; id: string }[] = [];
    let error: string | null = null;
    try {
      for (const change of proposal.changes) {
        const checked = draftShape(change.type).parse(change.data) as Record<string, unknown>;
        const saved = await store.saveDraft(
          change.action === 'update' ? (change.id ?? null) : null,
          change.type,
          checked,
          'mcp',
        );
        applied.push({ action: change.action, type: change.type, id: saved.id });
      }
    } catch (caught) {
      error = caught instanceof Error ? caught.message : 'Could not save every change';
    }
    const decided = await proposals.decide(id.data, 'approved', { result: { applied }, error });
    await notify(
      'mcp',
      `Approved AI suggestion: ${proposal.summary}`,
      `${String(applied.length)} draft${applied.length === 1 ? '' : 's'} saved`,
    );
    return c.json(decided ?? proposal);
  });

  admin.post('/proposals/:id/reject', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const decided = await proposals.decide(id.data, 'rejected', { result: null, error: null });
    if (!decided) {
      if (!(await proposals.get(id.data))) throw new NotFoundError();
      return fail(c, 409, 'conflict', 'This suggestion was already decided');
    }
    return c.json(decided);
  });

  // ---- deployments (website versions built by Vercel) --------------------------------------
  const notConfigured = (c: Context) =>
    fail(c, 503, 'deployments_disabled', 'The Vercel connection is not set up yet');

  admin.get('/deployments', async (c) => {
    const parsed = z
      .object({
        environment: z.enum(DEPLOYMENT_ENVIRONMENTS).optional(),
        limit: z.coerce.number().int().min(1).max(100).default(30),
      })
      .safeParse({
        environment: c.req.query('environment') ?? undefined,
        limit: c.req.query('limit') ?? undefined,
      });
    if (!parsed.success) return fail(c, 400, 'invalid_request', 'Invalid environment or limit');
    const items = await deployments.list(parsed.data.environment, parsed.data.limit);
    // Which one serves production right now (best effort: the list still works if Vercel cannot be reached).
    const currentProductionId = vercel
      ? await vercel.productionDeploymentId().catch(() => null)
      : null;
    return c.json({ items, configured: vercel !== null, currentProductionId });
  });

  admin.post('/deployments/sync', rateLimit('deployments-sync', 6, 60_000), async (c) => {
    if (!vercel) return notConfigured(c);
    try {
      const found = await vercel.listDeployments(50);
      const tracked = found.flatMap((d) => {
        const environment = environmentOf(d);
        return environment
          ? [
              {
                vercelDeploymentId: d.id,
                environment,
                branch: d.branch,
                status: d.status,
                commitSha: d.sha,
                commitMessage: d.message,
                deployedAt: new Date(d.createdAt).toISOString(),
              },
            ]
          : [];
      });
      await deployments.upsertMany(tracked);
      return c.json({ synced: tracked.length });
    } catch (error) {
      if (error instanceof VercelError) return fail(c, 502, 'vercel_error', error.message);
      throw error;
    }
  });

  // Points production traffic at an earlier version of the website. Content (projects, texts...) is NOT affected.
  admin.post('/deployments/:id/rollback', rateLimit('rollback', 3, 60_000), async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const body = await readJson(c, z.object({ confirm: z.literal(ROLLBACK_CONFIRMATION) }));
    if (body instanceof Response) return body;
    if (!vercel) return notConfigured(c);
    const target = await deployments.get(id.data);
    if (!target) throw new NotFoundError();
    if (target.environment !== 'main')
      return fail(
        c,
        422,
        'invalid_request',
        'Only production (main) versions can be rolled back to',
      );
    if (target.status !== 'READY')
      return fail(
        c,
        422,
        'invalid_request',
        'Only a version that built successfully can be rolled back to',
      );
    try {
      if ((await vercel.productionDeploymentId().catch(() => null)) === target.vercelDeploymentId)
        return fail(c, 409, 'conflict', 'This version is already live');
      await vercel.rollback(
        target.vercelDeploymentId,
        `Dashboard rollback to ${target.commitSha.slice(0, 7)}`,
      );
    } catch (error) {
      if (error instanceof VercelError) return fail(c, 502, 'vercel_error', error.message);
      throw error;
    }
    await notify(
      'deployment',
      `Production rolled back to ${target.commitSha.slice(0, 7)}`,
      target.commitMessage,
    );
    return c.json({ ok: true });
  });

  admin.get('/analytics', async (c) => {
    const days = z.coerce
      .number()
      .int()
      .min(1)
      .max(400)
      .default(30)
      .safeParse(c.req.query('days') ?? undefined);
    if (!days.success) return fail(c, 400, 'invalid_request', 'days must be between 1 and 400');
    return c.json(await analytics.summary(days.data, now()));
  });

  admin.get('/history', async (c) => c.json({ items: await store.recentActivity(20) }));

  admin.get('/history/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    return c.json({ items: await store.history(id.data) });
  });

  admin.post('/history/:id/restore', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const body = await readJson(c, z.object({ version: z.number().int().positive() }));
    if (body instanceof Response) return body;
    // Creates a NEW DRAFT only; published content is never overwritten.
    return c.json(presentAdmin(await store.restoreVersion(id.data, body.version)));
  });

  admin.get('/trash', async (c) => c.json({ items: (await store.listTrash()).map(presentAdmin) }));

  admin.post('/trash/:id/restore', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    return c.json(presentAdmin(await store.setTrashed(id.data, false, 'dashboard')));
  });

  admin.delete('/trash/:id', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const doomed = await store.get(id.data);
    await store.deletePermanently(id.data);
    if (doomed)
      await notify(
        'system',
        `Permanently deleted ${doomed.type.replace('_', ' ')}: ${labelOf(doomed)}`,
      );
    return c.body(null, 204);
  });

  // ---- notifications (dashboard only; read when opened; removed automatically after 30 days) ----
  admin.get('/notifications', async (c) => {
    const limit = z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .default(30)
      .safeParse(c.req.query('limit') ?? undefined);
    const before = z.iso.datetime({ offset: true }).optional().safeParse(c.req.query('before'));
    if (!limit.success || !before.success)
      return fail(c, 400, 'invalid_request', 'Invalid limit or before');
    const items = await ops.listNotifications(limit.data, before.data);
    const last = items.at(-1);
    return c.json({
      items,
      unread: await ops.unreadCount(),
      nextBefore: items.length === limit.data && last ? last.createdAt : null,
    });
  });

  admin.get('/notifications/unread-count', async (c) => c.json({ count: await ops.unreadCount() }));

  admin.post('/notifications/:id/open', async (c) => {
    const id = idSchema.safeParse(c.req.param('id'));
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    return c.json(await ops.openNotification(id.data));
  });

  // ---- scheduled cleanup (called daily by Vercel Cron with CRON_SECRET) ---------------------
  app.get('/api/cron/purge', rateLimit('cron', 10, 60_000), async (c) => {
    if (!env.cronSecret)
      return fail(c, 503, 'cron_disabled', 'Scheduled cleanup is not configured');
    const sha = (value: string) => createHash('sha256').update(value).digest();
    const given = sha(c.req.header('Authorization') ?? '');
    if (!timingSafeEqual(given, sha(`Bearer ${env.cronSecret}`))) {
      return fail(c, 401, 'unauthorized', 'Invalid credentials');
    }
    await ops.purgeExpired();
    // Uploads that were declared but never finished (older than 24 hours).
    const stale = await uploads.listStalePending(new Date(now().getTime() - 24 * 3600 * 1000));
    for (const rec of stale) {
      await storage.remove('originals', [rec.path]);
      await uploads.remove(rec.id);
    }
    c.header('Cache-Control', 'no-store');
    return c.json({ purged: true, staleUploadsRemoved: stale.length });
  });

  // The AI assistant's own address space (/mcp, /oauth/*, /.well-known/*), separate from /api.
  app.route(
    '/',
    createMcpApp({
      content: store,
      oauth,
      proposals,
      notify: (title, body) => notify('mcp', title, body),
      publicUrl: env.apiPublicUrl,
      adminUrl: env.adminAppUrl,
      now,
      rateLimit,
    }),
  );

  app.route('/api', admin);
  return app;
}

export { errorBody };
