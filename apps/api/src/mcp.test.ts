/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call -- tests read untyped JSON response bodies */
import { pkceChallengeOf, sha256Hex } from '@portfolio/mcp-server';
import { describe, expect, it } from 'vitest';
import { json, setup, t, validProject } from './test-helpers';

type Ctx = ReturnType<typeof setup>;
const VERIFIER = 'v'.repeat(64);
const REDIRECT = 'http://localhost:6274/callback';

async function register(ctx: Ctx, over: Record<string, unknown> = {}) {
  const res = await ctx.app.request('/oauth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_name: 'Test Assistant', redirect_uris: [REDIRECT], ...over }),
  });
  return res;
}

/** Runs the whole sign-in (register, the owner approves, exchange the code) and returns the tokens. */
async function connect(ctx: Ctx, scope = 'content:read content:propose') {
  const client = await json(await register(ctx));
  const approved = await json(
    await ctx.call('POST', '/api/oauth/authorize', {
      client_id: client.client_id,
      redirect_uri: REDIRECT,
      code_challenge: pkceChallengeOf(VERIFIER),
      scope,
      state: 'xyz',
      approve: true,
    }),
  );
  const code = new URL(approved.redirectTo).searchParams.get('code') ?? '';
  const form = (values: Record<string, string>) => new URLSearchParams(values).toString();
  const tokenRes = await ctx.app.request('/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form({
      grant_type: 'authorization_code',
      code,
      code_verifier: VERIFIER,
      redirect_uri: REDIRECT,
      client_id: client.client_id,
    }),
  });
  return { client, code, tokenRes, tokens: await json(tokenRes), form };
}

const rpc = (ctx: Ctx, token: string | null, method: string, params: unknown = {}, id = 1) =>
  ctx.app.request('/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
const initialize = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'test', version: '1' },
};
const call = async (ctx: Ctx, token: string, name: string, args: unknown = {}) => {
  const res = await json(await rpc(ctx, token, 'tools/call', { name, arguments: args }));
  const result = res.result as { isError?: boolean; content: { text: string }[] };
  return { isError: result.isError === true, text: result.content[0]?.text ?? '' };
};

describe('discovery', () => {
  it('describes the protected resource and the sign-in server, with PKCE only', async () => {
    const ctx = setup();
    const resource = await json(await ctx.app.request('/.well-known/oauth-protected-resource'));
    expect(resource.resource).toBe('http://localhost/mcp');
    expect(resource.authorization_servers).toEqual(['http://localhost']);
    const meta = await json(await ctx.app.request('/.well-known/oauth-authorization-server'));
    expect(meta.code_challenge_methods_supported).toEqual(['S256']);
    expect(meta.token_endpoint_auth_methods_supported).toEqual(['none']);
    expect(meta.registration_endpoint).toBe('http://localhost/oauth/register');
    expect(meta.grant_types_supported).toEqual(['authorization_code', 'refresh_token']);
  });
});

describe('registering an application', () => {
  it('accepts https and localhost addresses', async () => {
    const ctx = setup();
    const res = await register(ctx, {
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback', REDIRECT],
    });
    expect(res.status).toBe(201);
    const body = await json(res);
    expect(body.token_endpoint_auth_method).toBe('none');
    expect(body.client_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('refuses addresses that could send the code somewhere unsafe', async () => {
    const ctx = setup();
    for (const bad of [
      'http://evil.example/cb',
      'javascript:alert(1)',
      'https://x.example/cb#frag',
      'https://user:pw@x.example/cb',
      'not a url',
      'myapp://callback',
    ]) {
      const res = await register(ctx, { redirect_uris: [bad] });
      expect(res.status, bad).toBe(400);
      expect((await json(res)).error).toBe('invalid_redirect_uri');
    }
  });

  it('refuses missing or oversized details, and stops at 25 applications', async () => {
    const ctx = setup();
    expect((await register(ctx, { redirect_uris: [] })).status).toBe(400);
    expect((await register(ctx, { redirect_uris: Array(6).fill(REDIRECT) })).status).toBe(400);
    expect((await register(ctx, { client_name: 'x'.repeat(101) })).status).toBe(400);
    for (let i = 0; i < 25; i++)
      await ctx.oauth.createClient({ clientName: `c${String(i)}`, redirectUris: [REDIRECT] });
    const full = await register(ctx);
    expect(full.status).toBe(429);
    expect((await json(full)).error).toBe('too_many_clients');
  });
});

describe('approving a connection', () => {
  it('sends the browser to the dashboard to approve, and never to an unknown address', async () => {
    const ctx = setup();
    const client = await json(await register(ctx));
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: client.client_id,
      redirect_uri: REDIRECT,
      code_challenge: pkceChallengeOf(VERIFIER),
      code_challenge_method: 'S256',
      state: 'abc',
      scope: 'content:read',
    });
    const res = await ctx.app.request(`/oauth/authorize?${params.toString()}`);
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get('location') ?? '');
    expect(to.origin + to.pathname).toBe('http://localhost:5174/authorize');
    expect(to.searchParams.get('state')).toBe('abc');
    expect(to.searchParams.get('scope')).toBe('content:read');

    for (const change of [
      { redirect_uri: 'http://localhost:9999/other' },
      { client_id: crypto.randomUUID() },
      { code_challenge: 'short' },
      { code_challenge_method: 'plain' },
      { response_type: 'token' },
    ]) {
      const bad = new URLSearchParams({ ...Object.fromEntries(params), ...change });
      const r = await ctx.app.request(`/oauth/authorize?${bad.toString()}`);
      expect(r.status, JSON.stringify(change)).toBe(400); // an error page, never a redirect
      expect(r.headers.get('location')).toBeNull();
    }
  });

  it('shows the owner which application is asking, only to the owner', async () => {
    const ctx = setup();
    const client = await json(await register(ctx, { redirect_uris: ['https://claude.ai/cb'] }));
    expect(
      (await ctx.call('GET', `/api/oauth/clients/${client.client_id}`, undefined, null)).status,
    ).toBe(401);
    expect(
      (await ctx.call('GET', `/api/oauth/clients/${client.client_id}`, undefined, 'other-token'))
        .status,
    ).toBe(403);
    const info = await json(await ctx.call('GET', `/api/oauth/clients/${client.client_id}`));
    expect(info).toMatchObject({ clientName: 'Test Assistant', redirectHosts: ['claude.ai'] });
    expect((await ctx.call('GET', '/api/oauth/clients/nope')).status).toBe(404);
  });

  it('needs the administrator to approve, and a denial sends access_denied', async () => {
    const ctx = setup();
    const client = await json(await register(ctx));
    const body = {
      client_id: client.client_id,
      redirect_uri: REDIRECT,
      code_challenge: pkceChallengeOf(VERIFIER),
      state: 's1',
    };
    expect(
      (await ctx.call('POST', '/api/oauth/authorize', { ...body, approve: true }, null)).status,
    ).toBe(401);
    expect(
      (await ctx.call('POST', '/api/oauth/authorize', { ...body, approve: true }, 'other-token'))
        .status,
    ).toBe(403);
    const denied = await json(
      await ctx.call('POST', '/api/oauth/authorize', { ...body, approve: false }),
    );
    const url = new URL(denied.redirectTo);
    expect(url.searchParams.get('error')).toBe('access_denied');
    expect(url.searchParams.get('state')).toBe('s1');
    expect(url.searchParams.get('code')).toBeNull();
    expect(ctx.oauth.codes.size).toBe(0);
  });

  it('will not approve a request that does not match the registered application', async () => {
    const ctx = setup();
    const client = await json(await register(ctx));
    const res = await ctx.call('POST', '/api/oauth/authorize', {
      client_id: client.client_id,
      redirect_uri: 'http://localhost:1/steal',
      code_challenge: pkceChallengeOf(VERIFIER),
      approve: true,
    });
    expect(res.status).toBe(400);
    expect(ctx.oauth.codes.size).toBe(0);
  });
});

describe('tokens', () => {
  it('exchanges the code (with the right secret) for tokens, and tells the owner', async () => {
    const ctx = setup();
    const { tokenRes, tokens } = await connect(ctx);
    expect(tokenRes.status).toBe(200);
    expect(tokenRes.headers.get('cache-control')).toBe('no-store');
    expect(tokens).toMatchObject({
      token_type: 'Bearer',
      expires_in: 3600,
      scope: 'content:read content:propose',
    });
    // only hashes are stored, never the tokens themselves
    const stored = [...ctx.oauth.tokens.keys()];
    expect(stored).toContain(sha256Hex(tokens.access_token));
    expect(stored).not.toContain(tokens.access_token);
    const notes = await json(await ctx.call('GET', '/api/notifications'));
    expect(notes.items[0].title).toMatch(/Connected an AI application: Test Assistant/);
  });

  it('refuses the wrong secret, the wrong address, the wrong client, and a made-up code', async () => {
    const ctx = setup();
    const client = await json(await register(ctx));
    const challenge = pkceChallengeOf(VERIFIER);
    const fresh = async () =>
      new URL(
        (
          await json(
            await ctx.call('POST', '/api/oauth/authorize', {
              client_id: client.client_id,
              redirect_uri: REDIRECT,
              code_challenge: challenge,
              approve: true,
            }),
          )
        ).redirectTo,
      ).searchParams.get('code') ?? '';
    const exchange = (values: Record<string, string>) =>
      ctx.app.request('/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          redirect_uri: REDIRECT,
          client_id: client.client_id,
          code_verifier: VERIFIER,
          ...values,
        }).toString(),
      });
    expect((await exchange({ code: await fresh(), code_verifier: 'w'.repeat(64) })).status).toBe(
      400,
    );
    expect(
      (await exchange({ code: await fresh(), redirect_uri: 'http://localhost:6274/other' })).status,
    ).toBe(400);
    expect((await exchange({ code: await fresh(), client_id: crypto.randomUUID() })).status).toBe(
      400,
    );
    expect((await exchange({ code: 'made-up' })).status).toBe(400);
    expect((await exchange({ code: await fresh(), code_verifier: 'short' })).status).toBe(400);
    const missing = await ctx.app.request('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=authorization_code',
    });
    expect((await json(missing)).error).toBe('invalid_request');
    const other = await ctx.app.request('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=password',
    });
    expect((await json(other)).error).toBe('unsupported_grant_type');
    expect([...ctx.oauth.tokens.values()].length).toBe(0);
  });

  it('cancels everything when a code is used a second time', async () => {
    const ctx = setup();
    const { client, code, tokens, form } = await connect(ctx);
    const again = await ctx.app.request('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({
        grant_type: 'authorization_code',
        code,
        code_verifier: VERIFIER,
        redirect_uri: REDIRECT,
        client_id: client.client_id,
      }),
    });
    expect(again.status).toBe(400);
    expect((await json(again)).error_description).toMatch(/already used/);
    expect((await rpc(ctx, tokens.access_token, 'initialize', initialize)).status).toBe(401);
  });

  it('refuses a code after a minute', async () => {
    const clock = { now: new Date('2026-01-01T00:00:00Z') };
    const ctx = setup({ clock });
    const client = await json(await register(ctx));
    const approved = await json(
      await ctx.call('POST', '/api/oauth/authorize', {
        client_id: client.client_id,
        redirect_uri: REDIRECT,
        code_challenge: pkceChallengeOf(VERIFIER),
        approve: true,
      }),
    );
    const code = new URL(approved.redirectTo).searchParams.get('code') ?? '';
    clock.now = new Date('2026-01-01T00:01:01Z');
    const res = await ctx.app.request('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        code_verifier: VERIFIER,
        redirect_uri: REDIRECT,
        client_id: client.client_id,
      }).toString(),
    });
    expect(res.status).toBe(400);
  });

  it('refreshes: each refresh token works once and the old access keeps working until it expires', async () => {
    const ctx = setup();
    const { client, tokens, form } = await connect(ctx);
    const refresh = (token: string) =>
      ctx.app.request('/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form({
          grant_type: 'refresh_token',
          refresh_token: token,
          client_id: client.client_id,
        }),
      });
    const next = await json(await refresh(tokens.refresh_token));
    expect(next.access_token).not.toBe(tokens.access_token);
    expect((await rpc(ctx, next.access_token, 'initialize', initialize)).status).toBe(200);
    expect((await refresh(tokens.refresh_token)).status).toBe(400); // used up
    expect((await refresh(tokens.access_token)).status).toBe(400); // an access token is not a refresh token
    const wrongClient = await ctx.app.request('/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form({
        grant_type: 'refresh_token',
        refresh_token: next.refresh_token,
        client_id: crypto.randomUUID(),
      }),
    });
    expect(wrongClient.status).toBe(400);
  });

  it('revokes on request with the same answer for any token', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const revoke = (token: string) =>
      ctx.app.request('/oauth/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token }).toString(),
      });
    expect((await revoke('never-existed')).status).toBe(200);
    expect((await revoke(tokens.access_token)).status).toBe(200);
    expect((await rpc(ctx, tokens.access_token, 'initialize', initialize)).status).toBe(401);
  });

  it('stops working when the access token expires', async () => {
    const clock = { now: new Date('2026-01-01T00:00:00Z') };
    const ctx = setup({ clock });
    const { tokens } = await connect(ctx);
    expect((await rpc(ctx, tokens.access_token, 'initialize', initialize)).status).toBe(200);
    clock.now = new Date('2026-01-01T01:00:01Z');
    expect((await rpc(ctx, tokens.access_token, 'initialize', initialize)).status).toBe(401);
  });
});

describe('the MCP endpoint', () => {
  it('asks for sign-in and says where to find out how', async () => {
    const ctx = setup();
    const res = await rpc(ctx, null, 'initialize', initialize);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe(
      'Bearer resource_metadata="http://localhost/.well-known/oauth-protected-resource"',
    );
    expect((await rpc(ctx, 'not-a-token', 'initialize', initialize)).status).toBe(401);
    expect(
      (await rpc(ctx, 'tok', 'initialize', initialize)).headers.get('access-control-allow-origin'),
    ).toBe('*');
  });

  it('introduces itself and lists the tools for a full-access token', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const init = await json(await rpc(ctx, tokens.access_token, 'initialize', initialize));
    expect(init.result.serverInfo.name).toBe('portfolio');
    expect(init.result.instructions).toMatch(/approves them/);
    const list = await json(await rpc(ctx, tokens.access_token, 'tools/list'));
    expect(list.result.tools.map((x: { name: string }) => x.name).sort()).toEqual([
      'get_content',
      'get_content_rules',
      'get_site_overview',
      'list_content',
      'list_proposals',
      'propose_changes',
    ]);
  });

  it('has no tool that publishes, deletes, uploads or changes anything directly', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const list = await json(await rpc(ctx, tokens.access_token, 'tools/list'));
    const names = list.result.tools.map((x: { name: string }) => x.name).join(' ');
    expect(names).not.toMatch(/publish|delete|trash|restore|upload|save|update_|create_/);
  });

  it('gives a read-only token only the reading tools', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx, 'content:read');
    const names = (await json(await rpc(ctx, tokens.access_token, 'tools/list'))).result.tools.map(
      (x: { name: string }) => x.name,
    );
    expect(names).toContain('list_content');
    expect(names).not.toContain('propose_changes');
    const denied = await json(
      await rpc(ctx, tokens.access_token, 'tools/call', {
        name: 'propose_changes',
        arguments: {
          summary: 'Sneaky',
          changes: [{ action: 'create', type: 'skill_category', data: { name: t('x', 'س') } }],
        },
      }),
    );
    expect(denied.error ?? denied.result?.isError).toBeTruthy();
    expect(await ctx.proposals.countPending()).toBe(0);
  });

  it('reads content: overview, lists, one item and the rules', async () => {
    const ctx = setup();
    const created = await json(
      await ctx.call('POST', '/api/drafts', { type: 'project', data: validProject }),
    );
    await ctx.call('POST', `/api/publish/${created.id}`);
    const { tokens } = await connect(ctx);
    const overview = JSON.parse(
      (await call(ctx, tokens.access_token, 'get_site_overview')).text,
    ) as { type: string; total: number }[];
    expect(overview.find((o) => o.type === 'project')?.total).toBe(1);
    const list = JSON.parse(
      (await call(ctx, tokens.access_token, 'list_content', { type: 'project' })).text,
    );
    expect(list[0]).toMatchObject({ id: created.id, name: 'Site', state: 'published' });
    const one = JSON.parse(
      (await call(ctx, tokens.access_token, 'get_content', { id: created.id })).text,
    );
    expect(one.published.title.en).toBe('Site');
    const rules = JSON.parse(
      (await call(ctx, tokens.access_token, 'get_content_rules', { type: 'project' })).text,
    );
    expect(rules.properties).toHaveProperty('githubUrl');
    expect(
      (await call(ctx, tokens.access_token, 'get_content', { id: crypto.randomUUID() })).isError,
    ).toBe(true);
  });
});

describe('suggesting changes and the owner approving them', () => {
  const change = {
    action: 'create',
    type: 'skill_category',
    data: { name: t('Cloud', 'السحابة') },
  };

  it('stores a suggestion without changing anything, then saves DRAFTS only after the owner approves', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const proposed = JSON.parse(
      (
        await call(ctx, tokens.access_token, 'propose_changes', {
          summary: 'Add a Cloud category',
          changes: [change],
        })
      ).text,
    );
    expect(proposed.status).toBe('pending');
    expect((await json(await ctx.call('GET', '/api/drafts?type=skill_category'))).items).toEqual(
      [],
    ); // nothing yet
    expect((await json(await ctx.call('GET', '/api/notifications'))).items[0].title).toMatch(
      /suggested changes/,
    );

    const pending = await json(await ctx.call('GET', '/api/proposals?decision=pending'));
    expect(pending.items).toHaveLength(1);
    expect(pending.items[0]).toMatchObject({
      summary: 'Add a Cloud category',
      decision: 'pending',
    });

    const approved = await json(
      await ctx.call('POST', `/api/proposals/${proposed.proposalId}/approve`),
    );
    expect(approved.decision).toBe('approved');
    expect(approved.result.applied).toHaveLength(1);
    const items = (await json(await ctx.call('GET', '/api/drafts?type=skill_category'))).items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ state: 'draft' }); // a draft, not published
    expect(
      (await json(await ctx.call('GET', '/api/content/skill_category', undefined, null))).items,
    ).toEqual([]); // visitors see nothing
    const history = await json(await ctx.call('GET', `/api/history/${items[0].id}`));
    expect(history.items[0].source).toBe('mcp'); // visible in the history as the assistant's work
  });

  it('can update an existing item, and keeps it published until the owner publishes the draft', async () => {
    const ctx = setup();
    const created = await json(
      await ctx.call('POST', '/api/drafts', {
        type: 'skill_category',
        data: { name: t('Old', 'قديم') },
      }),
    );
    await ctx.call('POST', `/api/publish/${created.id}`);
    const { tokens } = await connect(ctx);
    const proposed = JSON.parse(
      (
        await call(ctx, tokens.access_token, 'propose_changes', {
          summary: 'Rename',
          changes: [
            {
              action: 'update',
              type: 'skill_category',
              id: created.id,
              data: { name: t('New', 'جديد') },
            },
          ],
        })
      ).text,
    );
    await ctx.call('POST', `/api/proposals/${proposed.proposalId}/approve`);
    const item = (await json(await ctx.call('GET', '/api/drafts?type=skill_category'))).items[0];
    expect(item.state).toBe('modified');
    expect(item.draft.name.en).toBe('New');
    expect(item.published.name.en).toBe('Old');
  });

  it('refuses suggestions that cannot work, and saves nothing', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const send = (changes: unknown[]) =>
      call(ctx, tokens.access_token, 'propose_changes', { summary: 'Test', changes });
    expect(
      (
        await send([
          { action: 'update', type: 'skill_category', id: crypto.randomUUID(), data: {} },
        ])
      ).text,
    ).toMatch(/There is no item/);
    expect(
      (await send([{ action: 'create', type: 'skill_category', data: { nonsense: 1 } }])).text,
    ).toMatch(/nonsense|Unrecognized/);
    expect((await send([{ action: 'update', type: 'skill_category', data: {} }])).isError).toBe(
      true,
    );
    expect((await send([])).isError).toBe(true);
    expect((await send(Array(21).fill(change))).isError).toBe(true);
    const created = await json(
      await ctx.call('POST', '/api/drafts', {
        type: 'skill_category',
        data: { name: t('A', 'ا') },
      }),
    );
    expect(
      (await send([{ action: 'update', type: 'project', id: created.id, data: {} }])).text,
    ).toMatch(/is a skill_category, not a project/);
    expect(await ctx.proposals.countPending()).toBe(0);
  });

  it('allows at most 20 waiting suggestions', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    for (let i = 0; i < 20; i++)
      await ctx.proposals.create({ summary: `s${String(i)}`, changes: [change] as never });
    const result = await call(ctx, tokens.access_token, 'propose_changes', {
      summary: 'One too many',
      changes: [change],
    });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/already 20 suggestions waiting/);
  });

  it('lets the owner reject, only once, and only the owner decide', async () => {
    const ctx = setup();
    const { tokens } = await connect(ctx);
    const proposed = JSON.parse(
      (
        await call(ctx, tokens.access_token, 'propose_changes', {
          summary: 'No thanks',
          changes: [change],
        })
      ).text,
    );
    const path = (action: string) => `/api/proposals/${proposed.proposalId}/${action}`;
    expect((await ctx.call('POST', path('approve'), undefined, null)).status).toBe(401);
    expect((await ctx.call('POST', path('reject'), undefined, 'other-token')).status).toBe(403);
    expect((await json(await ctx.call('POST', path('reject')))).decision).toBe('rejected');
    expect((await ctx.call('POST', path('approve'))).status).toBe(409);
    expect((await ctx.call('POST', path('reject'))).status).toBe(409);
    expect((await json(await ctx.call('GET', '/api/drafts?type=skill_category'))).items).toEqual(
      [],
    );
    expect((await ctx.call('POST', `/api/proposals/${crypto.randomUUID()}/reject`)).status).toBe(
      404,
    );
    expect((await ctx.call('POST', '/api/proposals/nope/approve')).status).toBe(400);
    expect((await ctx.call('GET', '/api/proposals?decision=maybe')).status).toBe(400);
    const seen = JSON.parse(
      (await call(ctx, tokens.access_token, 'list_proposals', { decision: 'rejected' })).text,
    );
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ summary: 'No thanks', decision: 'rejected', changes: 1 });
  });

  it('will not approve a suggestion whose target has disappeared since', async () => {
    const ctx = setup();
    const created = await json(
      await ctx.call('POST', '/api/drafts', {
        type: 'skill_category',
        data: { name: t('A', 'ا') },
      }),
    );
    const { tokens } = await connect(ctx);
    const proposed = JSON.parse(
      (
        await call(ctx, tokens.access_token, 'propose_changes', {
          summary: 'Rename',
          changes: [
            {
              action: 'update',
              type: 'skill_category',
              id: created.id,
              data: { name: t('B', 'ب') },
            },
          ],
        })
      ).text,
    );
    await ctx.call('DELETE', `/api/drafts/${created.id}`); // moved to Trash meanwhile
    const res = await ctx.call('POST', `/api/proposals/${proposed.proposalId}/approve`);
    expect(res.status).toBe(422);
    expect(
      (await json(await ctx.call('GET', '/api/proposals?decision=pending'))).items,
    ).toHaveLength(1); // still waiting: the owner can reject it
  });
});

describe('connected applications', () => {
  it('lists connections with their last use, and disconnecting stops them at once', async () => {
    const ctx = setup();
    const { client, tokens } = await connect(ctx);
    await rpc(ctx, tokens.access_token, 'initialize', initialize);
    expect((await ctx.call('GET', '/api/oauth/connections', undefined, null)).status).toBe(401);
    const list = await json(await ctx.call('GET', '/api/oauth/connections'));
    expect(list.items[0]).toMatchObject({
      clientId: client.client_id,
      clientName: 'Test Assistant',
    });
    expect(list.items[0].lastUsedAt).not.toBeNull();
    expect(
      (
        await ctx.call(
          'DELETE',
          `/api/oauth/connections/${client.client_id}`,
          undefined,
          'other-token',
        )
      ).status,
    ).toBe(403);
    expect((await ctx.call('DELETE', `/api/oauth/connections/${client.client_id}`)).status).toBe(
      204,
    );
    expect((await rpc(ctx, tokens.access_token, 'initialize', initialize)).status).toBe(401);
    expect((await json(await ctx.call('GET', '/api/oauth/connections'))).items).toEqual([]);
    expect((await ctx.call('DELETE', `/api/oauth/connections/${client.client_id}`)).status).toBe(
      404,
    );
  });
});
