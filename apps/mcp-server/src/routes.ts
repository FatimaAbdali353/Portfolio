import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import type { McpScope } from '@portfolio/types';
import { MCP_SCOPES } from '@portfolio/types';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { z } from 'zod';
import {
  ACCESS_TOKEN_SECONDS,
  MAX_CLIENTS,
  REFRESH_TOKEN_DAYS,
  checkAuthorizeRequest,
  normalizeScope,
} from './authorization';
import { randomToken, sha256Hex, verifyPkce } from './crypto';
import type { McpDeps, OAuthToken } from './deps';
import { isAllowedRedirectUri } from './redirects';
import { createMcpServer } from './tools';

const oauthError = (c: Context, status: 400 | 401 | 429, error: string, description: string) => {
  c.header('Cache-Control', 'no-store');
  return c.json({ error, error_description: description }, status);
};

const registration = z.object({
  client_name: z.string().trim().min(1).max(100).default('AI assistant'),
  redirect_uris: z.array(z.string()).min(1).max(5),
});

const scopesOf = (scope: string): McpScope[] =>
  scope.split(' ').filter((s): s is McpScope => (MCP_SCOPES as readonly string[]).includes(s));

/**
 * The AI assistant's door: OAuth 2.1 sign-in (discovery, registration, authorize, token, revoke) and the MCP endpoint.
 * The owner's approval happens in the dashboard (the API exposes that part to the signed-in administrator).
 */
export function createMcpApp(deps: McpDeps): Hono {
  const app = new Hono();
  const now = () => (deps.now ?? (() => new Date()))();
  const base = (c: Context) => (deps.publicUrl ?? new URL(c.req.url).origin).replace(/\/$/, '');
  const limit = (name: string, max: number, windowMs: number) =>
    deps.rateLimit
      ? deps.rateLimit(name, max, windowMs)
      : async (_c: Context, next: () => Promise<void>) => {
          await next();
        };
  // These are protocol endpoints that use tokens, never cookies, so they may be called from any web page.
  const open = cors({
    origin: '*',
    allowHeaders: ['Authorization', 'Content-Type', 'mcp-protocol-version', 'mcp-session-id'],
    allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    exposeHeaders: ['WWW-Authenticate'],
  });
  app.use('/.well-known/*', open);
  app.use('/oauth/*', open);
  app.use('/mcp', open);

  // ---- discovery ----------------------------------------------------------------------------
  app.get('/.well-known/oauth-protected-resource', (c) =>
    c.json({
      resource: `${base(c)}/mcp`,
      authorization_servers: [base(c)],
      scopes_supported: MCP_SCOPES,
      bearer_methods_supported: ['header'],
    }),
  );
  app.get('/.well-known/oauth-authorization-server', (c) =>
    c.json({
      issuer: base(c),
      authorization_endpoint: `${base(c)}/oauth/authorize`,
      token_endpoint: `${base(c)}/oauth/token`,
      registration_endpoint: `${base(c)}/oauth/register`,
      revocation_endpoint: `${base(c)}/oauth/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: MCP_SCOPES,
    }),
  );

  // ---- registration (the assistant introduces itself) ---------------------------------------
  app.post('/oauth/register', limit('oauth-register', 10, 3_600_000), async (c) => {
    const parsed = registration.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success)
      return c.json(
        {
          error: 'invalid_client_metadata',
          error_description: 'client_name and 1 to 5 redirect_uris are required',
        },
        400,
      );
    if (!parsed.data.redirect_uris.every(isAllowedRedirectUri))
      return c.json(
        {
          error: 'invalid_redirect_uri',
          error_description:
            'Redirect addresses must be https (or http on localhost) and have no fragment',
        },
        400,
      );
    if ((await deps.oauth.countClients()) >= MAX_CLIENTS)
      return c.json(
        {
          error: 'too_many_clients',
          error_description:
            'Too many applications are registered. The owner can disconnect old ones in the dashboard.',
        },
        429,
      );
    const client = await deps.oauth.createClient({
      clientName: parsed.data.client_name,
      redirectUris: [...new Set(parsed.data.redirect_uris)],
    });
    return c.json(
      {
        client_id: client.clientId,
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      },
      201,
    );
  });

  // ---- authorize (the browser arrives here; the owner approves in the dashboard) ------------
  app.get('/oauth/authorize', limit('oauth-authorize', 60, 60_000), async (c) => {
    const check = await checkAuthorizeRequest(deps, c.req.query());
    if (!check.ok) return c.json({ error: 'invalid_request', error_description: check.error }, 400);
    const url = new URL(`${deps.adminUrl.replace(/\/$/, '')}/authorize`);
    url.searchParams.set('client_id', check.params.clientId);
    url.searchParams.set('redirect_uri', check.params.redirectUri);
    url.searchParams.set('code_challenge', check.params.codeChallenge);
    url.searchParams.set('scope', check.params.scope);
    if (check.params.state !== undefined) url.searchParams.set('state', check.params.state);
    return c.redirect(url.toString(), 302);
  });

  // ---- token --------------------------------------------------------------------------------
  const issue = async (clientId: string, scope: string, codeHash: string | null) => {
    const at = now();
    const access = randomToken(32);
    const refresh = randomToken(32);
    await deps.oauth.saveToken({
      tokenHash: sha256Hex(access),
      kind: 'access',
      clientId,
      scope,
      codeHash,
      expiresAt: new Date(at.getTime() + ACCESS_TOKEN_SECONDS * 1000).toISOString(),
    });
    await deps.oauth.saveToken({
      tokenHash: sha256Hex(refresh),
      kind: 'refresh',
      clientId,
      scope,
      codeHash,
      expiresAt: new Date(at.getTime() + REFRESH_TOKEN_DAYS * 86_400_000).toISOString(),
    });
    return {
      access_token: access,
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_SECONDS,
      refresh_token: refresh,
      scope,
    };
  };

  app.post('/oauth/token', limit('oauth-token', 30, 60_000), async (c) => {
    const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
    const field = (name: string): string | undefined =>
      typeof form[name] === 'string' ? form[name] : undefined;
    c.header('Cache-Control', 'no-store');
    c.header('Pragma', 'no-cache');

    if (field('grant_type') === 'authorization_code') {
      const [code, verifier, redirectUri, clientId] = [
        field('code'),
        field('code_verifier'),
        field('redirect_uri'),
        field('client_id'),
      ];
      if (!code || !verifier || !redirectUri || !clientId)
        return oauthError(
          c,
          400,
          'invalid_request',
          'code, code_verifier, redirect_uri and client_id are required',
        );
      const codeHash = sha256Hex(code);
      const taken = await deps.oauth.takeCode(codeHash, now());
      if (taken.status === 'used') {
        // A code was presented twice: someone may have copied it. Cancel everything it produced.
        await deps.oauth.revokeByCode(codeHash);
        return oauthError(c, 400, 'invalid_grant', 'The code was already used');
      }
      if (taken.status !== 'ok')
        return oauthError(c, 400, 'invalid_grant', 'The code is invalid or has expired');
      if (taken.code.clientId !== clientId || taken.code.redirectUri !== redirectUri)
        return oauthError(
          c,
          400,
          'invalid_grant',
          'The code was issued for a different client or address',
        );
      if (!verifyPkce(verifier, taken.code.codeChallenge))
        return oauthError(c, 400, 'invalid_grant', 'The code_verifier does not match');
      return c.json(await issue(clientId, taken.code.scope, codeHash));
    }

    if (field('grant_type') === 'refresh_token') {
      const [refresh, clientId] = [field('refresh_token'), field('client_id')];
      if (!refresh || !clientId)
        return oauthError(c, 400, 'invalid_request', 'refresh_token and client_id are required');
      const hash = sha256Hex(refresh);
      const token = await deps.oauth.findToken(hash);
      if (
        token?.kind !== 'refresh' ||
        token.clientId !== clientId ||
        token.revokedAt ||
        new Date(token.expiresAt) <= now()
      )
        return oauthError(c, 400, 'invalid_grant', 'The refresh token is invalid or has expired');
      await deps.oauth.revokeToken(hash); // each refresh token works once; a new pair replaces it
      return c.json(await issue(clientId, token.scope, token.codeHash));
    }
    return oauthError(c, 400, 'unsupported_grant_type', 'Use authorization_code or refresh_token');
  });

  app.post('/oauth/revoke', limit('oauth-revoke', 30, 60_000), async (c) => {
    const form = (await c.req.parseBody().catch(() => ({}))) as Record<string, unknown>;
    if (typeof form['token'] === 'string') await deps.oauth.revokeToken(sha256Hex(form['token']));
    c.header('Cache-Control', 'no-store');
    return c.body(null, 200); // always the same answer, so it cannot be used to test tokens
  });

  // ---- the MCP endpoint ---------------------------------------------------------------------
  app.use(
    '/mcp',
    bodyLimit({ maxSize: 256 * 1024, onError: (c) => c.json({ error: 'payload_too_large' }, 413) }),
  );
  app.all('/mcp', limit('mcp', 120, 60_000), async (c) => {
    const unauthorized = (description: string) => {
      c.header(
        'WWW-Authenticate',
        `Bearer resource_metadata="${base(c)}/.well-known/oauth-protected-resource"`,
      );
      c.header('Cache-Control', 'no-store');
      return c.json({ error: 'unauthorized', error_description: description }, 401);
    };
    const header = c.req.header('Authorization');
    const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!bearer) return unauthorized('Sign in is required');
    const hash = sha256Hex(bearer);
    const token: OAuthToken | null = await deps.oauth.findToken(hash);
    if (token?.kind !== 'access' || token.revokedAt || new Date(token.expiresAt) <= now())
      return unauthorized('The access token is invalid or has expired');
    await deps.oauth.touchToken(hash, now());

    const server = createMcpServer(deps, scopesOf(normalizeScope(token.scope)));
    // Without a session id generator the transport is stateless: nothing is kept between requests.
    const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await server.connect(transport);
    return transport.handleRequest(c.req.raw);
  });

  return app;
}
