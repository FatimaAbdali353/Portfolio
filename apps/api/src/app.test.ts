/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument -- tests read untyped JSON response bodies */
import { healthResponseSchema } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import { buildOpenApiSpec } from './openapi';
import { ADMIN, json, setup, t, validProject } from './test-helpers';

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

  it('sign-out ends the session on the server: the same token stops working at once', async () => {
    const { call } = setup();
    expect((await call('GET', '/api/drafts')).status).toBe(200);
    expect((await call('POST', '/api/auth/logout')).status).toBe(204);
    const after = await call('GET', '/api/drafts');
    expect(after.status).toBe(401);
    expect((await json(after)).error.code).toBe('unauthorized');
  });

  it('sign-out needs a valid administrator token and leaves other tokens alone', async () => {
    const { call } = setup();
    expect((await call('POST', '/api/auth/logout', undefined, null)).status).toBe(401);
    expect((await call('POST', '/api/auth/logout', undefined, 'garbage')).status).toBe(401);
    expect((await call('POST', '/api/auth/logout', undefined, 'other-token')).status).toBe(403);
    expect((await call('GET', '/api/drafts')).status).toBe(200); // the administrator was not signed out by those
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
  it('blocks publishing a project without a valid GitHub link', async () => {
    const { call } = setup();
    const draft = { ...validProject, githubUrl: 'not-a-url' } as Record<string, unknown>;
    const created = await json(await call('POST', '/api/drafts', { type: 'project', data: draft }));
    expect(created.state).toBe('draft');
    const res = await call('POST', `/api/publish/${created.id}`);
    expect(res.status).toBe(422);
    const fields = (await json(res)).error.details.fieldErrors;
    expect(Object.keys(fields)).toEqual(expect.arrayContaining(['githubUrl']));
  });

  it('never sends the retired Live Demo link to visitors, even when an old project still stores it', async () => {
    const { call } = setup();
    const created = await json(
      await call('POST', '/api/drafts', {
        type: 'project',
        data: { ...validProject, liveDemoUrl: 'https://old.example.com' },
      }),
    );
    expect((await call('POST', `/api/publish/${created.id}`)).status).toBe(200);
    const items = (await json(await call('GET', '/api/content/project', undefined, null))).items;
    expect(items).toHaveLength(1);
    expect(items[0].data).not.toHaveProperty('liveDemoUrl');
    expect(items[0].data.githubUrl).toBe(validProject.githubUrl);
  });

  it('publishes a project that has no Live Demo link at all', async () => {
    const { call } = setup();
    const without: Record<string, unknown> = { ...validProject };
    delete without['liveDemoUrl'];
    const created = await json(
      await call('POST', '/api/drafts', { type: 'project', data: without }),
    );
    expect((await call('POST', `/api/publish/${created.id}`)).status).toBe(200);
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

describe('the Vercel project of the website', () => {
  it('is read from WEBSITE_PROJECT_ID and never from the VERCEL_PROJECT_ID that Vercel fills with the API itself', async () => {
    const { loadEnv: load } = await import('./env');
    expect(load({ WEBSITE_PROJECT_ID: 'prj_website' }).vercelProjectId).toBe('prj_website');
    // On Vercel this variable always exists and holds the API's own project: it must not be used.
    expect(load({ VERCEL_PROJECT_ID: 'prj_the_api_itself' }).vercelProjectId).toBeUndefined();
    expect(
      load({ VERCEL_PROJECT_ID: 'prj_the_api_itself', WEBSITE_PROJECT_ID: 'prj_website' })
        .vercelProjectId,
    ).toBe('prj_website');
  });
});

describe('API documentation inputs', () => {
  it('describes a request body for every endpoint that reads one', () => {
    const paths = buildOpenApiSpec().paths as Record<
      string,
      Record<string, { requestBody?: unknown }>
    >;
    const needBody = [
      ['/api/errors', 'post'],
      ['/api/auth/login', 'post'],
      ['/api/auth/reset-password', 'post'],
      ['/api/auth/update-password', 'post'],
      ['/api/reorder', 'post'],
      ['/api/analytics/pageview', 'post'],
      ['/api/deployments/{id}/rollback', 'post'],
      ['/api/drafts', 'post'],
      ['/api/drafts/{id}', 'put'],
      ['/api/history/{id}/restore', 'post'],
    ] as const;
    for (const [path, method] of needBody)
      expect(paths[path]?.[method]?.requestBody, `${method} ${path}`).toBeDefined();
  });
});
