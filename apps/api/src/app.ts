import type { ContentEntry, HealthResponse } from '@portfolio/types';
import { contentTypeSchema, draftShape, entryState, publishSchemas } from '@portfolio/types';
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
import { loadPublicMedia } from './media';
import type { StorageAdapter } from './storage';
import type { ContentStore } from './store';
import type { UploadStore } from './upload-store';
import { uploadRoutes } from './uploads-routes';

export interface Deps {
  env: Env;
  store: ContentStore;
  auth: Auth;
  uploads: UploadStore;
  storage: StorageAdapter;
}

const idSchema = z.uuid();
const dataSchema = z.record(z.string(), z.unknown());
const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(256),
});
const resetSchema = z.object({ email: z.email().max(254) });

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

export function createApp({ env, store, auth, uploads, storage }: Deps) {
  const app = new Hono();

  app.use('*', secureHeaders());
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
        data: e.published,
        media: media.get(e.id) ?? [],
      })),
    });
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
    '/drafts',
    '/drafts/*',
    '/publish/*',
    '/history',
    '/history/*',
    '/trash',
    '/trash/*',
    '/uploads',
    '/uploads/*',
  ]) {
    admin.use(path, limiter, requireAdmin);
  }
  admin.route('/uploads', uploadRoutes({ uploads, storage, store }));

  admin.get('/auth/me', (c) => c.json({ email: env.adminEmail }));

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
    return c.json(presentAdmin(await store.publish(id.data, 'dashboard')));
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
    await store.deletePermanently(id.data);
    return c.body(null, 204);
  });

  app.route('/api', admin);
  return app;
}

export { errorBody };
