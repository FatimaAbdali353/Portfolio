/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call -- tests read untyped JSON response bodies */
import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  VercelError,
  createVercelClient,
  environmentOf,
  parseVercelDeployments,
  parseWebhookEvent,
} from './vercel';
import type { VercelDeployment } from './vercel';
import { fakeVercel, json, setup } from './test-helpers';

const dep = (over: Partial<VercelDeployment> = {}): VercelDeployment => ({
  id: 'dpl_1',
  branch: 'main',
  sha: 'a'.repeat(40),
  message: 'Add things',
  status: 'READY',
  createdAt: Date.UTC(2026, 10, 17, 10),
  target: 'production',
  ...over,
});

describe('reading Vercel', () => {
  it('reads the list, keeps only git deployments, and shortens the commit message to its first line', () => {
    const list = parseVercelDeployments({
      deployments: [
        {
          uid: 'dpl_a',
          state: 'ready',
          created: 5,
          target: 'production',
          meta: {
            githubCommitRef: 'main',
            githubCommitSha: 's1',
            githubCommitMessage: 'First line\n\nSecond line\nCo-Authored-By: x',
          },
        },
        {
          id: 'dpl_b',
          readyState: 'ERROR',
          createdAt: 6,
          meta: { githubCommitRef: 'dev', githubCommitSha: 's2' },
        },
        { id: 'dpl_cli', state: 'READY', created: 7, meta: {} }, // not from git: skipped
        { state: 'READY', created: 8, meta: { githubCommitRef: 'dev', githubCommitSha: 's3' } }, // no id: skipped
        'garbage',
      ],
    });
    expect(list.map((d) => [d.id, d.status, d.message])).toEqual([
      ['dpl_a', 'READY', 'First line'],
      ['dpl_b', 'ERROR', ''],
    ]);
    expect(parseVercelDeployments(null)).toEqual([]);
    expect(parseVercelDeployments({ nope: 1 })).toEqual([]);
  });

  it('maps branches to the three environments and ignores the rest', () => {
    expect(environmentOf({ branch: 'dev', target: null })).toBe('dev');
    expect(environmentOf({ branch: 'uat', target: null })).toBe('uat');
    expect(environmentOf({ branch: 'main', target: null })).toBe('main');
    expect(environmentOf({ branch: 'whatever', target: 'production' })).toBe('main');
    expect(environmentOf({ branch: 'feature/x', target: null })).toBeNull();
  });

  it('talks to the right Vercel addresses with the secret token and the team, and reports Vercel errors plainly', async () => {
    const headersSeen: unknown[] = [];
    const fetcher = vi.fn((input: string | URL | Request, init?: RequestInit) => {
      headersSeen.push(init?.headers);
      const url = new URL(String(input instanceof Request ? input.url : input));
      const body = url.pathname.startsWith('/v6/deployments')
        ? {
            deployments: [
              {
                id: 'd',
                state: 'READY',
                created: 1,
                meta: { githubCommitRef: 'dev', githubCommitSha: 's' },
              },
            ],
          }
        : url.pathname.startsWith('/v9/projects')
          ? { targets: { production: { id: 'dpl_live' } } }
          : { error: { message: 'Not allowed' } };
      const status = url.pathname.includes('/rollback/') ? 403 : 200;
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    });
    const client = createVercelClient(
      { token: 'secret', teamId: 'team_1', projectId: 'prj_1' },
      fetcher,
    );
    expect((await client.listDeployments(10))[0]?.id).toBe('d');
    expect(await client.productionDeploymentId()).toBe('dpl_live');
    await expect(client.rollback('dpl_x', 'why')).rejects.toThrow('Not allowed');
    const calls = fetcher.mock.calls.map(([u]) => new URL(u instanceof Request ? u.url : u));
    expect(calls[0]?.searchParams.get('projectId')).toBe('prj_1');
    expect(calls.every((u) => u.searchParams.get('teamId') === 'team_1')).toBe(true);
    expect(calls[2]?.pathname).toBe('/v1/projects/prj_1/rollback/dpl_x');
    expect((headersSeen[0] as Record<string, string>)['Authorization']).toBe('Bearer secret');
  });
});

describe('when Vercel refuses the token', () => {
  it('explains what to do instead of repeating the short Vercel sentence, and keeps what Vercel said', async () => {
    const refuse = (status: number) =>
      createVercelClient(
        { token: 't', teamId: 'team_1', projectId: 'prj_1' },
        vi.fn(() =>
          Promise.resolve(
            new Response(
              JSON.stringify({
                error: { message: "You don't have permission to list the deployment." },
              }),
              { status },
            ),
          ),
        ),
      );
    for (const status of [401, 403]) {
      await expect(refuse(status).listDeployments(5)).rejects.toThrow(
        /Create a token that can see the project "fatima-hasan"/,
      );
      await expect(refuse(status).listDeployments(5)).rejects.toThrow(
        /Vercel said: You don't have permission/,
      );
    }
  });

  it('leaves other Vercel problems as they were', async () => {
    const client = createVercelClient(
      { token: 't', teamId: 'team_1', projectId: 'prj_1' },
      vi.fn(() => Promise.resolve(new Response('{}', { status: 500 }))),
    );
    await expect(client.listDeployments(5)).rejects.toThrow('Vercel answered 500');
  });
});

describe('which version is live', () => {
  const clientWith = (project: unknown, goodList: unknown[] = []) => {
    const fetcher = vi.fn((input: string | URL | Request) => {
      const url = new URL(String(input instanceof Request ? input.url : input));
      const body = url.pathname.startsWith('/v9/projects') ? project : { deployments: goodList };
      return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
    });
    return {
      fetcher,
      client: createVercelClient({ token: 't', teamId: 'team_1', projectId: 'prj_1' }, fetcher),
    };
  };
  const good = {
    id: 'dpl_good',
    state: 'READY',
    created: 1,
    meta: { githubCommitRef: 'main', githubCommitSha: 's' },
  };

  it('trusts the production version Vercel names when it built successfully', async () => {
    const { client, fetcher } = clientWith({
      targets: { production: { id: 'dpl_live', readyState: 'READY' } },
    });
    expect(await client.productionDeploymentId()).toBe('dpl_live');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('never calls a FAILED build the live one: the newest successful production version is', async () => {
    const { client, fetcher } = clientWith(
      { targets: { production: { id: 'dpl_failed', readyState: 'ERROR' } } },
      [good],
    );
    expect(await client.productionDeploymentId()).toBe('dpl_good');
    const second = fetcher.mock.calls[1]?.[0] ?? '';
    const asked = new URL(second instanceof Request ? second.url : second);
    expect(asked.searchParams.get('target')).toBe('production');
    expect(asked.searchParams.get('state')).toBe('READY');
  });

  it('says nothing is live when no production build ever succeeded', async () => {
    const { client } = clientWith({
      targets: { production: { id: 'dpl_failed', readyState: 'ERROR' } },
    });
    expect(await client.productionDeploymentId()).toBeNull();
  });
});

describe('deployment list and sync', () => {
  it('needs the administrator', async () => {
    const { call } = setup();
    expect((await call('GET', '/api/deployments', undefined, null)).status).toBe(401);
    expect((await call('GET', '/api/deployments', undefined, 'other-token')).status).toBe(403);
    expect((await call('POST', '/api/deployments/sync', undefined, null)).status).toBe(401);
  });

  it('is empty and says the connection is not set up until Vercel is configured', async () => {
    const { call } = setup();
    const res = await json(await call('GET', '/api/deployments'));
    expect(res).toMatchObject({ items: [], configured: false, currentProductionId: null });
    const sync = await call('POST', '/api/deployments/sync');
    expect(sync.status).toBe(503);
    expect((await json(sync)).error.code).toBe('deployments_disabled');
  });

  it('copies tracked versions from Vercel, filters by environment, and reports the live one', async () => {
    const vercel = fakeVercel([
      dep({ id: 'dpl_prod', branch: 'main', createdAt: Date.UTC(2026, 10, 17, 12) }),
      dep({
        id: 'dpl_dev',
        branch: 'dev',
        target: null,
        status: 'ERROR',
        createdAt: Date.UTC(2026, 10, 17, 13),
      }),
      dep({ id: 'dpl_feature', branch: 'feature/x', target: null }),
    ]);
    vercel.state.production = 'dpl_prod';
    const { call } = setup({ vercel: vercel.client });
    expect((await json(await call('POST', '/api/deployments/sync'))).synced).toBe(2);
    const all = await json(await call('GET', '/api/deployments'));
    expect(all.items.map((i: { vercelDeploymentId: string }) => i.vercelDeploymentId)).toEqual([
      'dpl_dev',
      'dpl_prod',
    ]);
    expect(all.configured).toBe(true);
    expect(all.currentProductionId).toBe('dpl_prod');
    const onlyMain = await json(await call('GET', '/api/deployments?environment=main'));
    expect(onlyMain.items).toHaveLength(1);
    expect(onlyMain.items[0]).toMatchObject({
      environment: 'main',
      status: 'READY',
      commitMessage: 'Add things',
    });
    // syncing again updates instead of duplicating
    vercel.state.list = [dep({ id: 'dpl_prod', status: 'CANCELED' })];
    await call('POST', '/api/deployments/sync');
    const again = await json(await call('GET', '/api/deployments?environment=main'));
    expect(again.items).toHaveLength(1);
    expect(again.items[0].status).toBe('CANCELED');
  });

  it('rejects a bad environment or limit, and shows a Vercel failure as a 502', async () => {
    const vercel = fakeVercel();
    const { call } = setup({ vercel: vercel.client });
    expect((await call('GET', '/api/deployments?environment=nope')).status).toBe(400);
    expect((await call('GET', '/api/deployments?limit=0')).status).toBe(400);
    vercel.client.listDeployments = () => Promise.reject(new VercelError('Could not reach Vercel'));
    const failed = await call('POST', '/api/deployments/sync');
    expect(failed.status).toBe(502);
    expect((await json(failed)).error.code).toBe('vercel_error');
  });
});

describe('rolling back', () => {
  async function ready() {
    const vercel = fakeVercel([
      dep({ id: 'dpl_old', createdAt: Date.UTC(2026, 10, 10) }),
      dep({ id: 'dpl_new', createdAt: Date.UTC(2026, 10, 17) }),
      dep({ id: 'dpl_broken', status: 'ERROR', createdAt: Date.UTC(2026, 10, 12) }),
      dep({ id: 'dpl_dev', branch: 'dev', target: null, createdAt: Date.UTC(2026, 10, 15) }),
    ]);
    vercel.state.production = 'dpl_new';
    const ctx = setup({ vercel: vercel.client });
    await ctx.call('POST', '/api/deployments/sync');
    const items = (await json(await ctx.call('GET', '/api/deployments'))).items as {
      id: string;
      vercelDeploymentId: string;
    }[];
    const id = (vid: string) => items.find((i) => i.vercelDeploymentId === vid)?.id ?? '';
    return { ...ctx, vercel, id };
  }

  it('does nothing without the typed confirmation word', async () => {
    const { call, vercel, id } = await ready();
    expect((await call('POST', `/api/deployments/${id('dpl_old')}/rollback`, {})).status).toBe(400);
    expect(
      (await call('POST', `/api/deployments/${id('dpl_old')}/rollback`, { confirm: 'yes' })).status,
    ).toBe(400);
    expect((await call('POST', `/api/deployments/${id('dpl_old')}/rollback`)).status).toBe(400);
    expect(vercel.state.rollbacks).toEqual([]);
  });

  it('needs the administrator', async () => {
    const { call, id } = await ready();
    const path = `/api/deployments/${id('dpl_old')}/rollback`;
    expect((await call('POST', path, { confirm: 'ROLLBACK' }, null)).status).toBe(401);
    expect((await call('POST', path, { confirm: 'ROLLBACK' }, 'other-token')).status).toBe(403);
  });

  it('rolls production back to an earlier good version and records a notification', async () => {
    const { call, vercel, id } = await ready();
    const res = await call('POST', `/api/deployments/${id('dpl_old')}/rollback`, {
      confirm: 'ROLLBACK',
    });
    expect(res.status).toBe(200);
    expect(vercel.state.rollbacks).toEqual(['dpl_old']);
    const notes = await json(await call('GET', '/api/notifications'));
    expect(notes.items[0]).toMatchObject({ kind: 'deployment' });
    expect(notes.items[0].title).toMatch(/Production rolled back to/);
  });

  it('refuses anything that is not a successful production version, or the one already live', async () => {
    const { call, vercel, id } = await ready();
    const go = (vid: string) =>
      call('POST', `/api/deployments/${id(vid)}/rollback`, { confirm: 'ROLLBACK' });
    expect((await go('dpl_dev')).status).toBe(422); // not production
    expect((await go('dpl_broken')).status).toBe(422); // did not build
    expect((await go('dpl_new')).status).toBe(409); // already live
    expect(vercel.state.rollbacks).toEqual([]);
  });

  it('answers 404 for a version it does not know', async () => {
    const { call } = await ready();
    const res = await call(
      'POST',
      '/api/deployments/00000000-0000-4000-8000-0000000000ff/rollback',
      {
        confirm: 'ROLLBACK',
      },
    );
    expect(res.status).toBe(404);
  });

  it('says so plainly when Vercel refuses, and when Vercel is not set up', async () => {
    const { call, vercel, id } = await ready();
    vercel.state.failNext = true;
    const refused = await call('POST', `/api/deployments/${id('dpl_old')}/rollback`, {
      confirm: 'ROLLBACK',
    });
    expect(refused.status).toBe(502);
    expect((await json(refused)).error.message).toBe('Vercel said no');
    const bare = setup();
    expect(
      (
        await bare.call('POST', '/api/deployments/00000000-0000-4000-8000-0000000000ff/rollback', {
          confirm: 'ROLLBACK',
        })
      ).status,
    ).toBe(503);
  });
});

describe('Vercel webhook', () => {
  const secret = 'a-long-webhook-secret';
  const event = (type: string, over: Record<string, unknown> = {}) =>
    JSON.stringify({
      type,
      createdAt: Date.UTC(2026, 10, 17, 10),
      payload: {
        target: 'production',
        deployment: {
          id: 'dpl_w',
          meta: {
            githubCommitRef: 'main',
            githubCommitSha: 'abcdef1234567',
            githubCommitMessage: 'Ship it\n\nbody',
          },
        },
        ...over,
      },
    });
  const sign = (raw: string, key = secret) => createHmac('sha1', key).update(raw).digest('hex');
  const post = (ctx: ReturnType<typeof setup>, raw: string, signature: string | null) =>
    ctx.app.request('/api/webhooks/vercel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(signature ? { 'x-vercel-signature': signature } : {}),
      },
      body: raw,
    });

  it('is switched off until a secret is set', async () => {
    const ctx = setup();
    expect((await post(ctx, event('deployment.succeeded'), 'x')).status).toBe(503);
  });

  it('refuses a missing or wrong signature, and stores nothing', async () => {
    const ctx = setup({ webhookSecret: secret });
    const raw = event('deployment.succeeded');
    expect((await post(ctx, raw, null)).status).toBe(401);
    expect((await post(ctx, raw, sign(raw, 'another-secret-value'))).status).toBe(401);
    expect((await json(await ctx.call('GET', '/api/deployments'))).items).toEqual([]);
  });

  it('records a version that went live and tells the administrator', async () => {
    const ctx = setup({ webhookSecret: secret });
    const raw = event('deployment.succeeded');
    expect((await post(ctx, raw, sign(raw))).status).toBe(202);
    const list = await json(await ctx.call('GET', '/api/deployments'));
    expect(list.items[0]).toMatchObject({
      vercelDeploymentId: 'dpl_w',
      environment: 'main',
      status: 'READY',
      commitMessage: 'Ship it',
    });
    const notes = await json(await ctx.call('GET', '/api/notifications'));
    expect(notes.items[0].title).toMatch(/is live \(main\)/);
    expect(notes.items[0].body).toBe('abcdef1 Ship it');
  });

  it('records a failed build, and a started build without a notification', async () => {
    const ctx = setup({ webhookSecret: secret });
    const started = event('deployment.created');
    await post(ctx, started, sign(started));
    expect((await json(await ctx.call('GET', '/api/notifications'))).items).toEqual([]);
    const failed = event('deployment.error');
    await post(ctx, failed, sign(failed));
    const list = await json(await ctx.call('GET', '/api/deployments'));
    expect(list.items).toHaveLength(1); // the same version, now failed
    expect(list.items[0].status).toBe('ERROR');
    expect((await json(await ctx.call('GET', '/api/notifications'))).items[0].title).toMatch(
      /failed to build/,
    );
  });

  it('quietly ignores events it does not track', async () => {
    const ctx = setup({ webhookSecret: secret });
    for (const raw of [
      event('project.created'),
      event('deployment.succeeded', {
        target: null,
        deployment: { id: 'x', meta: { githubCommitRef: 'feature/x', githubCommitSha: 's' } },
      }),
      'not json',
    ]) {
      const res = await post(ctx, raw, sign(raw));
      expect(res.status).toBe(202);
    }
    expect((await json(await ctx.call('GET', '/api/deployments'))).items).toEqual([]);
  });

  it('parses events directly', () => {
    expect(parseWebhookEvent('{}')).toBeNull();
    expect(parseWebhookEvent(event('deployment.ready'))?.record.status).toBe('READY');
  });
});
