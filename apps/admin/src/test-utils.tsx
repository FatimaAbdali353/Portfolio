import type { ContentType } from '@portfolio/types';
import type {
  ConnectionRecord,
  ContentVersion,
  DeploymentRecord,
  ErrorRecord,
  NotificationRecord,
  ProposalRecord,
} from '@portfolio/types';
import { entryState, publishSchemas } from '@portfolio/types';
import { PreferencesProvider } from '@portfolio/ui';
import { findMissingTranslations } from '@portfolio/utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { z } from 'zod';
import type { AdminEntry } from './api/client';
import type { UploadItem } from './api/uploads';
import { AuthProvider } from './auth/AuthProvider';
import { saveSession } from './auth/session';
import { routes } from './routes';

type Stored = Omit<AdminEntry, 'state' | 'missingTranslations'>;

/** A small in-memory copy of the API (see docs/api.md), so whole flows can be tested without a server. */
export function fakeApi() {
  const store = new Map<string, Stored>();
  const uploads = new Map<string, UploadItem & { replacesId: string | null }>();
  const versions = new Map<string, ContentVersion[]>();
  const notifications: NotificationRecord[] = [];
  const errorList: ErrorRecord[] = [];
  const deploymentList: DeploymentRecord[] = [];
  const proposalList: ProposalRecord[] = [];
  const connectionList: ConnectionRecord[] = [];
  const oauthClients = new Map<string, { clientName: string; redirectHosts: string[] }>();
  const analyticsData = { current: null as unknown };
  const assistant = { failApprove: false, lastAuthorize: null as unknown };
  const vercel = {
    configured: true,
    production: null as string | null,
    rollbacks: [] as string[],
    synced: 0,
  };
  const calls: { method: string; path: string; body: unknown; auth: string | null }[] = [];
  const clock = { n: 0 };
  const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock.n++)).toISOString();
  const present = (e: Stored): AdminEntry => ({
    ...e,
    state: entryState(e),
    missingTranslations: findMissingTranslations(e.draft ?? e.published),
  });
  const json = (body: unknown, status = 200) =>
    Promise.resolve(
      new Response(status === 204 ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  const error = (status: number, code: string, message: string, details?: unknown) =>
    json({ error: { code, message, ...(details === undefined ? {} : { details }) } }, status);

  const record = (
    entry: Stored,
    action: ContentVersion['action'],
    data: Record<string, unknown> | null,
    source: ContentVersion['source'] = 'dashboard',
  ) => {
    const list = versions.get(entry.id) ?? [];
    list.push({
      id: crypto.randomUUID(),
      entryId: entry.id,
      version: list.length + 1,
      action,
      source,
      data: data === null ? null : structuredClone(data),
      note: null,
      createdAt: stamp(),
    });
    versions.set(entry.id, list);
  };

  const add = (
    type: ContentType,
    data: Record<string, unknown>,
    { published = false, trashed = false }: { published?: boolean; trashed?: boolean } = {},
  ): Stored => {
    const entry: Stored = {
      id: crypto.randomUUID(),
      type,
      draft: published ? null : data,
      published: published ? data : null,
      sortOrder: 0,
      publishedAt: published ? stamp() : null,
      deletedAt: trashed ? stamp() : null,
      createdAt: stamp(),
      updatedAt: stamp(),
    };
    store.set(entry.id, entry);
    record(entry, 'create', data);
    return entry;
  };

  const fetcher = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      'http://x',
    );
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body =
      typeof init?.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    const path = url.pathname;
    calls.push({ method, path, body, auth: headers.get('Authorization') });

    if (path === '/api/auth/login') {
      return body?.['password'] === 'right-password'
        ? json({ accessToken: 'tok', refreshToken: 'r', expiresIn: 3600 })
        : error(401, 'invalid_credentials', 'Incorrect email or password');
    }
    if (path === '/api/auth/logout' && method === 'POST')
      return Promise.resolve(new Response(null, { status: 204 }));
    if (path === '/api/auth/reset-password') return json({ message: 'sent' }, 202);
    if (path === '/api/auth/update-password') {
      if (body?.['accessToken'] !== 'recovery-token') {
        return error(401, 'invalid_token', 'This reset link is invalid or has expired');
      }
      return String(body['password']).includes('weak')
        ? error(
            422,
            'password_refused',
            'The password could not be set. Try a longer or less common password.',
          )
        : json({ message: 'Password updated. You can sign in now.' });
    }
    if (headers.get('Authorization') !== 'Bearer tok')
      return error(401, 'unauthorized', 'Sign in required');

    // ---- uploads (see docs/api.md "Uploads") ----
    const present_upload = (u: UploadItem & { replacesId: string | null }): UploadItem => {
      const copy: Partial<typeof u> = { ...u };
      delete copy.replacesId; // the dashboard never sees this field
      return copy as UploadItem;
    };
    if (path === '/api/uploads' && method === 'POST') {
      const id = crypto.randomUUID();
      const b = body ?? {};
      const kind = b['kind'] as UploadItem['kind'];
      if (
        kind !== 'certificate_file' &&
        kind !== 'cv_file' &&
        b['mimeType'] === 'application/pdf'
      ) {
        return error(422, 'invalid_file', 'PDFs are only allowed for certificate files');
      }
      const record = {
        id,
        entryId: b['entryId'] as string,
        kind,
        status: 'pending' as const,
        mimeType: b['mimeType'] as string,
        sizeBytes: b['sizeBytes'] as number,
        width: null,
        height: null,
        sortOrder: uploads.size,
        originalFilename: b['filename'] as string,
        createdAt: stamp(),
        previewUrl: null,
        thumbUrl: null,
        replacesId: (b['replaceId'] as string | undefined) ?? null,
      };
      uploads.set(id, record);
      return json(
        { upload: present_upload(record), signedUrl: `memory://upload/${id}`, token: 't' },
        201,
      );
    }
    if (path === '/api/uploads' && method === 'GET') {
      const entryId = url.searchParams.get('entryId');
      const kind = url.searchParams.get('kind');
      return json({
        items: [...uploads.values()]
          .filter((u) => u.status === 'ready' && u.entryId === entryId && u.kind === kind)
          .map(present_upload),
      });
    }
    const uploadMatch = /^\/api\/uploads\/([^/]+)(\/complete|\/original)?$/.exec(path);
    if (uploadMatch) {
      const record = uploads.get(uploadMatch[1] ?? '');
      if (!record) return error(404, 'not_found', 'Item not found');
      if (uploadMatch[2] === '/complete' && method === 'POST') {
        if ((record.originalFilename ?? '').startsWith('bad')) {
          uploads.delete(record.id);
          return error(
            422,
            'invalid_file',
            'The file is not the type it claims to be (PNG, JPEG, WebP or PDF only)',
          );
        }
        record.status = 'ready';
        if (record.mimeType !== 'application/pdf') {
          record.width = 1600;
          record.height = 900;
          record.previewUrl = `https://cdn.test/${record.id}/preview.webp`;
          record.thumbUrl = `https://cdn.test/${record.id}/thumb.webp`;
        }
        if (record.replacesId) uploads.delete(record.replacesId);
        return json(present_upload(record));
      }
      if (uploadMatch[2] === '/original' && method === 'GET') {
        return json({ url: `https://signed.test/${record.id}`, expiresIn: 60 });
      }
      if (!uploadMatch[2] && method === 'DELETE') {
        uploads.delete(record.id);
        return json(null, 204);
      }
    }

    const live = [...store.values()].filter((e) => e.deletedAt === null);
    if (path === '/api/drafts' && method === 'GET') {
      const type = url.searchParams.get('type');
      return json({
        items: live
          .filter((e) => !type || e.type === type)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt))
          .map(present),
      });
    }
    if (path === '/api/drafts' && method === 'POST') {
      return json(
        present(add(body?.['type'] as ContentType, body?.['data'] as Record<string, unknown>)),
        201,
      );
    }
    const id = path.split('/')[3] ?? '';
    const entry = store.get(id);
    if (path.startsWith('/api/drafts/') && method === 'PUT' && entry) {
      entry.draft = body?.['data'] as Record<string, unknown>;
      entry.updatedAt = stamp();
      record(entry, 'update', entry.draft);
      return json(present(entry));
    }
    if (path.startsWith('/api/drafts/') && method === 'DELETE' && entry) {
      entry.deletedAt = stamp();
      return json(present(entry));
    }
    if (path.startsWith('/api/publish/') && entry) {
      if (!entry.draft)
        return error(409, 'nothing_to_publish', 'This item has no draft to publish');
      const check = publishSchemas[entry.type].safeParse(entry.draft);
      if (!check.success) {
        return error(
          422,
          'validation_failed',
          'Fix these problems before publishing',
          z.flattenError(check.error as z.ZodError),
        );
      }
      entry.published = entry.draft;
      entry.draft = null;
      entry.publishedAt = stamp();
      record(entry, 'publish', entry.published);
      return json(present(entry));
    }
    if (path === '/api/trash' && method === 'GET') {
      return json({ items: [...store.values()].filter((e) => e.deletedAt !== null).map(present) });
    }
    if (path.startsWith('/api/trash/') && path.endsWith('/restore') && entry) {
      entry.deletedAt = null;
      return json(present(entry));
    }
    if (path.startsWith('/api/trash/') && method === 'DELETE' && entry) {
      store.delete(id);
      return json(null, 204);
    }
    if (path === '/api/history') return json({ items: [] });
    if (path === '/api/reorder' && method === 'POST') {
      ((body?.['ids'] ?? []) as string[]).forEach((id, index) => {
        const target = store.get(id);
        if (target) target.sortOrder = index;
      });
      return json({ ok: true });
    }
    const historyMatch = /^\/api\/history\/([^/]+)(\/restore)?$/.exec(path);
    if (historyMatch) {
      const target = store.get(historyMatch[1] ?? '');
      if (!target) return error(404, 'not_found', 'Item not found');
      if (!historyMatch[2]) return json({ items: versions.get(target.id) ?? [] });
      const wanted = (versions.get(target.id) ?? []).find((v) => v.version === body?.['version']);
      if (!wanted?.data) return error(404, 'not_found', 'Item not found');
      target.draft = structuredClone(wanted.data);
      target.updatedAt = stamp();
      record(target, 'restore', target.draft, 'restore');
      return json(present(target));
    }
    if (path === '/api/notifications/unread-count') {
      return json({ count: notifications.filter((n) => n.readAt === null).length });
    }
    if (path === '/api/notifications' && method === 'GET') {
      const limit = Number(url.searchParams.get('limit') ?? 30);
      const before = url.searchParams.get('before');
      const sorted = [...notifications]
        .filter((n) => !before || n.createdAt < before)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const items = sorted.slice(0, limit);
      return json({
        items,
        unread: notifications.filter((n) => n.readAt === null).length,
        nextBefore: items.length === limit ? (items.at(-1)?.createdAt ?? null) : null,
      });
    }
    const noteMatch = /^\/api\/notifications\/([^/]+)\/open$/.exec(path);
    if (noteMatch && method === 'POST') {
      const note = notifications.find((n) => n.id === noteMatch[1]);
      if (!note) return error(404, 'not_found', 'Item not found');
      note.readAt ??= stamp();
      return json(note);
    }
    if (path === '/api/deployments' && method === 'GET') {
      const environment = url.searchParams.get('environment');
      return json({
        items: deploymentList
          .filter((d) => !environment || d.environment === environment)
          .sort((a, b) => b.deployedAt.localeCompare(a.deployedAt)),
        configured: vercel.configured,
        currentProductionId: vercel.production,
      });
    }
    if (path === '/api/deployments/sync' && method === 'POST') {
      if (!vercel.configured)
        return error(503, 'deployments_disabled', 'The Vercel connection is not set up yet');
      vercel.synced += 1;
      return json({ synced: deploymentList.length });
    }
    const rollbackMatch = /^\/api\/deployments\/([^/]+)\/rollback$/.exec(path);
    if (rollbackMatch && method === 'POST') {
      const target = deploymentList.find((d) => d.id === rollbackMatch[1]);
      if (!target) return error(404, 'not_found', 'Item not found');
      if (body?.['confirm'] !== 'ROLLBACK')
        return error(400, 'invalid_request', 'Request body is invalid');
      vercel.rollbacks.push(target.vercelDeploymentId);
      vercel.production = target.vercelDeploymentId;
      return json({ ok: true });
    }
    if (path === '/api/analytics' && method === 'GET') {
      const days = Number(url.searchParams.get('days') ?? 30);
      const base = (analyticsData.current ?? {
        total: 0,
        topPages: [],
        referrers: [],
        locales: [],
        devices: [],
        perDay: Array.from({ length: days }, (_, i) => ({
          date: `2026-01-${String(i + 1).padStart(2, '0')}`,
          count: 0,
        })),
      }) as Record<string, unknown>;
      return json({ days, ...base });
    }
    if (path === '/api/proposals' && method === 'GET') {
      const decision = url.searchParams.get('decision');
      return json({ items: proposalList.filter((p) => !decision || p.decision === decision) });
    }
    const proposalMatch = /^\/api\/proposals\/([^/]+)\/(approve|reject)$/.exec(path);
    if (proposalMatch && method === 'POST') {
      const proposal = proposalList.find((p) => p.id === proposalMatch[1]);
      if (!proposal) return error(404, 'not_found', 'Item not found');
      if (proposal.decision !== 'pending')
        return error(409, 'conflict', 'This suggestion was already decided');
      if (proposalMatch[2] === 'approve' && assistant.failApprove) {
        return error(
          422,
          'validation_failed',
          'Some changes can no longer be applied. Reject this suggestion instead.',
          {
            problems: ['Change 1: There is no item with id x'],
          },
        );
      }
      proposal.decision = proposalMatch[2] === 'approve' ? 'approved' : 'rejected';
      proposal.result =
        proposal.decision === 'approved'
          ? {
              applied: proposal.changes.map((c) => ({
                action: c.action,
                type: c.type,
                id: c.id ?? crypto.randomUUID(),
              })),
            }
          : null;
      return json(proposal);
    }
    if (path === '/api/oauth/connections' && method === 'GET')
      return json({ items: connectionList });
    const connectionMatch = /^\/api\/oauth\/connections\/([^/]+)$/.exec(path);
    if (connectionMatch && method === 'DELETE') {
      const index = connectionList.findIndex((c) => c.clientId === connectionMatch[1]);
      if (index < 0) return error(404, 'not_found', 'Item not found');
      connectionList.splice(index, 1);
      return json(null, 204);
    }
    const clientMatch = /^\/api\/oauth\/clients\/([^/]+)$/.exec(path);
    if (clientMatch && method === 'GET') {
      const known = oauthClients.get(clientMatch[1] ?? '');
      return known
        ? json({ clientId: clientMatch[1], ...known })
        : error(404, 'not_found', 'Item not found');
    }
    if (path === '/api/oauth/authorize' && method === 'POST') {
      assistant.lastAuthorize = body;
      const target = new URL(String(body?.['redirect_uri']));
      if (body?.['approve'] === true) target.searchParams.set('code', 'one-time-code');
      else target.searchParams.set('error', 'access_denied');
      if (typeof body?.['state'] === 'string') target.searchParams.set('state', body['state']);
      return json({ redirectTo: target.toString() });
    }
    if (path === '/api/errors' && method === 'GET') {
      return json({ items: [...errorList].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
    }
    if (path === '/api/errors' && method === 'DELETE') {
      errorList.length = 0;
      return json(null, 204);
    }
    return error(404, 'not_found', 'Route not found');
  });
  const addNotification = (
    over: Partial<NotificationRecord> & { title: string },
  ): NotificationRecord => {
    const note: NotificationRecord = {
      id: crypto.randomUUID(),
      kind: 'system',
      body: null,
      readAt: null,
      createdAt: stamp(),
      ...over,
    };
    notifications.push(note);
    return note;
  };
  const addError = (over: Partial<ErrorRecord> & { message: string }): ErrorRecord => {
    const rec: ErrorRecord = {
      id: crypto.randomUUID(),
      stack: null,
      page: null,
      createdAt: stamp(),
      ...over,
    };
    errorList.push(rec);
    return rec;
  };
  const addDeployment = (over: Partial<DeploymentRecord>): DeploymentRecord => {
    const record: DeploymentRecord = {
      id: crypto.randomUUID(),
      vercelDeploymentId: `dpl_${crypto.randomUUID().slice(0, 8)}`,
      environment: 'main',
      branch: 'main',
      status: 'READY',
      commitSha: 'a'.repeat(40),
      commitMessage: 'A change',
      deployedAt: stamp(),
      ...over,
    };
    deploymentList.push(record);
    return record;
  };
  const addProposal = (over: Partial<ProposalRecord>): ProposalRecord => {
    const record: ProposalRecord = {
      id: crypto.randomUUID(),
      summary: 'Add a Cloud category',
      changes: [
        {
          action: 'create',
          type: 'skill_category',
          data: { name: { en: 'Cloud', ar: 'السحابة' } },
        },
      ],
      decision: 'pending',
      result: null,
      error: null,
      createdAt: stamp(),
      decidedAt: null,
      ...over,
    };
    proposalList.push(record);
    return record;
  };
  const addConnection = (over: Partial<ConnectionRecord> = {}): ConnectionRecord => {
    const record: ConnectionRecord = {
      clientId: crypto.randomUUID(),
      clientName: 'Claude',
      connectedAt: stamp(),
      lastUsedAt: null,
      ...over,
    };
    connectionList.push(record);
    return record;
  };
  return {
    fetch: fetcher,
    store,
    uploads,
    calls,
    add,
    versions,
    notifications,
    addNotification,
    addError,
    addDeployment,
    vercel,
    addProposal,
    addConnection,
    oauthClients,
    assistant,
    analyticsData,
  };
}

export function signIn() {
  saveSession({ token: 'tok', expiresAt: Date.now() + 3600_000 });
}

/** Renders the whole admin at an address, with every provider, like main.tsx does. */
export function renderAdmin(path: string, { idleLimitMs }: { idleLimitMs?: number } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <PreferencesProvider lockLocale="en">
      <QueryClientProvider client={client}>
        <AuthProvider {...(idleLimitMs === undefined ? {} : { idleLimitMs })}>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </PreferencesProvider>,
  );
  return { ...view, router };
}

export function stubMatchMedia() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
