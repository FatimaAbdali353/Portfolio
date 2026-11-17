/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument -- tests read untyped JSON response bodies */
import { healthResponseSchema } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import type { Auth } from './auth';
import { createApp } from './app';
import { loadEnv } from './env';
import { createMemoryStore } from './memory-store';
import { buildOpenApiSpec } from './openapi';

const ADMIN = 'admin@example.com';
const fakeAuth: Auth = {
  login: (email, password) =>
    Promise.resolve(
      email === ADMIN && password === 'correct'
        ? { accessToken: 'admin-token', refreshToken: 'r', expiresIn: 3600 }
        : null,
    ),
  verify: (token) =>
    Promise.resolve(
      token === 'admin-token' ? ADMIN : token === 'other-token' ? 'other@example.com' : null,
    ),
  sendPasswordReset: () => Promise.resolve(),
};

function setup() {
  const env = loadEnv({
    APP_ENV: 'uat',
    CORS_ORIGINS: 'http://localhost:5174',
    ADMIN_EMAIL: ADMIN,
  });
  const app = createApp({ env, store: createMemoryStore(), auth: fakeAuth });
  const call = (
    method: string,
    path: string,
    body?: unknown,
    token: string | null = 'admin-token',
    headers: Record<string, string> = {},
  ) =>
    app.request(path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { app, call };
}

const t = (en: string, ar: string) => ({ en, ar });
const validProject = {
  title: t('Site', 'موقع'),
  shortDescription: t('Short', 'قصير'),
  description: t('Long', 'طويل'),
  status: 'completed',
  categories: ['web'],
  technologies: [{ name: 'React' }],
  features: [],
  role: t('Dev', 'مطور'),
  challenges: t('', ''),
  githubUrl: 'https://github.com/x/y',
  liveDemoUrl: 'https://example.com',
  featured: false,
  screenshotIds: [],
};
const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped test JSON

describe('public API', () => {
  it('health returns a valid payload', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/health', undefined, null);
    expect(healthResponseSchema.parse(await res.json()).env).toBe('uat');
  });

  it('unknown routes return a structured 404', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/nope', undefined, null);
    expect(res.status).toBe(404);
    expect((await json(res)).error.code).toBe('not_found');
  });

  it('rejects unlisted CORS origins', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/health', undefined, null, {
      Origin: 'https://evil.example',
    });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('serves only published content and never drafts', async () => {
    const { call } = setup();
    const created = await json(
      await call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    expect(
      (await json(await call('GET', '/api/content/project', undefined, null))).items,
    ).toHaveLength(0);
    await call('POST', `/api/publish/${created.id}`);
    const pub = await json(await call('GET', '/api/content/project', undefined, null));
    expect(pub.items).toHaveLength(1);
    expect(pub.items[0].data.title.en).toBe('Site');
  });

  it('rejects unknown content types', async () => {
    const { call } = setup();
    expect((await call('GET', '/api/content/secrets', undefined, null)).status).toBe(400);
  });
});

describe('authentication', () => {
  it('admin routes need a valid token for the administrator', async () => {
    const { call } = setup();
    expect((await call('GET', '/api/drafts', undefined, null)).status).toBe(401);
    expect((await call('GET', '/api/drafts', undefined, 'garbage')).status).toBe(401);
    expect((await call('GET', '/api/drafts', undefined, 'other-token')).status).toBe(403);
    expect((await call('GET', '/api/drafts')).status).toBe(200);
  });

  it('login works for the admin and gives the same error for bad email or password', async () => {
    const { call } = setup();
    const ok = await call('POST', '/api/auth/login', { email: ADMIN, password: 'correct' }, null);
    expect((await json(ok)).accessToken).toBe('admin-token');
    const badPassword = await call(
      'POST',
      '/api/auth/login',
      { email: ADMIN, password: 'nope' },
      null,
    );
    const badEmail = await call(
      'POST',
      '/api/auth/login',
      { email: 'x@example.com', password: 'correct' },
      null,
    );
    expect(badPassword.status).toBe(401);
    expect(await json(badPassword)).toEqual(await json(badEmail));
  });

  it('rate-limits repeated login attempts', async () => {
    const { call } = setup();
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) {
      statuses.push(
        (await call('POST', '/api/auth/login', { email: ADMIN, password: 'x' }, null)).status,
      );
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
  });

  it('password reset always answers 202', async () => {
    const { call } = setup();
    expect((await call('POST', '/api/auth/reset-password', { email: ADMIN }, null)).status).toBe(
      202,
    );
    expect(
      (await call('POST', '/api/auth/reset-password', { email: 'who@example.com' }, null)).status,
    ).toBe(202);
  });
});

describe('draft and publish workflow', () => {
  it('blocks publishing a project without valid GitHub and Live Demo links', async () => {
    const { call } = setup();
    const draft = { ...validProject, githubUrl: 'not-a-url' } as Record<string, unknown>;
    delete draft.liveDemoUrl;
    const created = await json(await call('POST', '/api/drafts', { type: 'project', data: draft }));
    expect(created.state).toBe('draft');
    const res = await call('POST', `/api/publish/${created.id}`);
    expect(res.status).toBe(422);
    const fields = (await json(res)).error.details.fieldErrors;
    expect(Object.keys(fields)).toEqual(expect.arrayContaining(['githubUrl', 'liveDemoUrl']));
  });

  it('rejects unknown fields in a draft', async () => {
    const { call } = setup();
    const res = await call('POST', '/api/drafts', {
      type: 'project',
      data: { title: t('a', 'ب'), hack: 1 },
    });
    expect(res.status).toBe(422);
  });

  it('editing a published item changes only the draft until it is published again', async () => {
    const { call } = setup();
    const { id } = await json(
      await call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    await call('POST', `/api/publish/${id}`);
    const edited = await json(
      await call('PUT', `/api/drafts/${id}`, { data: { ...validProject, title: t('New', '') } }),
    );
    expect(edited.state).toBe('modified');
    expect(edited.missingTranslations).toContain('title');
    const pub = await json(await call('GET', '/api/content/project', undefined, null));
    expect(pub.items[0].data.title.en).toBe('Site');
  });

  it('restoring a version creates a draft and leaves published content alone', async () => {
    const { call } = setup();
    const { id } = await json(
      await call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    await call('POST', `/api/publish/${id}`);
    await call('PUT', `/api/drafts/${id}`, { data: { ...validProject, title: t('V2', 'ن2') } });
    await call('POST', `/api/publish/${id}`);
    const restored = await json(await call('POST', `/api/history/${id}/restore`, { version: 1 }));
    expect(restored.state).toBe('modified');
    expect(restored.draft.title.en).toBe('Site');
    expect(restored.published.title.en).toBe('V2');
    const history = (await json(await call('GET', `/api/history/${id}`))).items;
    expect(history[0].action).toBe('restore');
  });

  it('publishing with no draft is a conflict', async () => {
    const { call } = setup();
    const { id } = await json(
      await call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    await call('POST', `/api/publish/${id}`);
    expect((await call('POST', `/api/publish/${id}`)).status).toBe(409);
  });
});

describe('trash', () => {
  it('trash hides from public, restores, and permanent delete needs Trash first', async () => {
    const { call } = setup();
    const { id } = await json(
      await call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    await call('POST', `/api/publish/${id}`);
    expect((await call('DELETE', `/api/trash/${id}`)).status).toBe(409);
    expect((await call('DELETE', `/api/drafts/${id}`)).status).toBe(200);
    expect(
      (await json(await call('GET', '/api/content/project', undefined, null))).items,
    ).toHaveLength(0);
    expect((await json(await call('GET', '/api/trash'))).items).toHaveLength(1);
    expect((await call('POST', `/api/trash/${id}/restore`)).status).toBe(200);
    expect(
      (await json(await call('GET', '/api/content/project', undefined, null))).items,
    ).toHaveLength(1);
    await call('DELETE', `/api/drafts/${id}`);
    expect((await call('DELETE', `/api/trash/${id}`)).status).toBe(204);
    expect((await json(await call('GET', '/api/trash'))).items).toHaveLength(0);
  });

  it('rejects malformed ids', async () => {
    const { call } = setup();
    expect((await call('POST', '/api/publish/not-a-uuid')).status).toBe(400);
  });
});

describe('API documentation', () => {
  it('documents every registered route', () => {
    const { app } = setup();
    const documented = new Set(
      Object.entries(buildOpenApiSpec().paths).flatMap(([path, ops]) =>
        Object.keys(ops).map(
          (method) => `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`,
        ),
      ),
    );
    const registered = app.routes
      .filter((r) => r.method !== 'ALL' && r.path.startsWith('/api/'))
      .map((r) => `${r.method} ${r.path}`);
    expect(registered.filter((route) => !documented.has(route))).toEqual([]);
  });
});

describe('environment', () => {
  it('treats blank values as unset and the server refuses to start without required settings', async () => {
    const { loadEnv: load, requireServerEnv } = await import('./env');
    const env = load({ ADMIN_EMAIL: '', SUPABASE_URL: 'https://x.supabase.co' });
    expect(env.adminEmail).toBeUndefined();
    expect(() => requireServerEnv(env)).toThrow(/Missing required settings/);
  });
});

describe('API documentation inputs', () => {
  it('describes a request body for every endpoint that reads one', () => {
    const paths = buildOpenApiSpec().paths as Record<
      string,
      Record<string, { requestBody?: unknown }>
    >;
    const needBody = [
      ['/api/auth/login', 'post'],
      ['/api/auth/reset-password', 'post'],
      ['/api/drafts', 'post'],
      ['/api/drafts/{id}', 'put'],
      ['/api/history/{id}/restore', 'post'],
    ] as const;
    for (const [path, method] of needBody)
      expect(paths[path]?.[method]?.requestBody, `${method} ${path}`).toBeDefined();
  });
});
