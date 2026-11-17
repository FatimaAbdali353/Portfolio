import { MCP_SCOPES } from '@portfolio/types';
import { ALL_SCOPES } from './deps';
import type { McpDeps, OAuthClient } from './deps';
import { randomToken, sha256Hex } from './crypto';

export const ACCESS_TOKEN_SECONDS = 3600;
export const REFRESH_TOKEN_DAYS = 30;
const CODE_SECONDS = 60;
export const MAX_CLIENTS = 25;

export interface AuthorizeParams {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  state: string | undefined;
}

export type AuthorizeCheck =
  { ok: true; client: OAuthClient; params: AuthorizeParams } | { ok: false; error: string };

/** Keeps only scopes we know; none asked for means all of them. */
export function normalizeScope(requested: string | undefined | null): string {
  const asked = (requested ?? '').split(/\s+/).filter(Boolean);
  const known = asked.filter((s) => (MCP_SCOPES as readonly string[]).includes(s));
  return (known.length > 0 ? [...new Set(known)] : [...ALL_SCOPES]).join(' ');
}

/** Checks the start of a sign-in. A wrong client or redirect address is never redirected to. */
export async function checkAuthorizeRequest(
  deps: Pick<McpDeps, 'oauth'>,
  input: Record<string, string | undefined>,
): Promise<AuthorizeCheck> {
  const clientId = input['client_id'];
  const redirectUri = input['redirect_uri'];
  if (!clientId || !redirectUri)
    return { ok: false, error: 'client_id and redirect_uri are required' };
  const client = await deps.oauth.getClient(clientId).catch(() => null);
  if (!client) return { ok: false, error: 'Unknown client' };
  if (!client.redirectUris.includes(redirectUri))
    return { ok: false, error: 'redirect_uri is not one the client registered' };
  if (input['response_type'] !== undefined && input['response_type'] !== 'code')
    return { ok: false, error: 'Only response_type=code is supported' };
  const challenge = input['code_challenge'];
  if (!challenge || !/^[A-Za-z0-9\-._~]{43,128}$/.test(challenge))
    return { ok: false, error: 'A valid PKCE code_challenge is required' };
  if (input['code_challenge_method'] !== undefined && input['code_challenge_method'] !== 'S256')
    return { ok: false, error: 'Only code_challenge_method=S256 is supported' };
  const state = input['state'];
  if (state !== undefined && state.length > 500) return { ok: false, error: 'state is too long' };
  return {
    ok: true,
    client,
    params: {
      clientId,
      redirectUri,
      codeChallenge: challenge,
      scope: normalizeScope(input['scope']),
      state,
    },
  };
}

const withParams = (base: string, values: Record<string, string | undefined>): string => {
  const url = new URL(base);
  for (const [key, value] of Object.entries(values))
    if (value !== undefined) url.searchParams.set(key, value);
  return url.toString();
};

/** The owner said yes: make a one-time code (valid for a minute) and say where to send the browser. */
export async function approveAuthorization(
  deps: Pick<McpDeps, 'oauth' | 'now'>,
  params: AuthorizeParams,
): Promise<string> {
  const now = (deps.now ?? (() => new Date()))();
  const code = randomToken(32);
  await deps.oauth.saveCode({
    codeHash: sha256Hex(code),
    clientId: params.clientId,
    redirectUri: params.redirectUri,
    codeChallenge: params.codeChallenge,
    scope: params.scope,
    expiresAt: new Date(now.getTime() + CODE_SECONDS * 1000).toISOString(),
  });
  return withParams(params.redirectUri, { code, state: params.state });
}

/** The owner said no. */
export const denyAuthorization = (params: AuthorizeParams): string =>
  withParams(params.redirectUri, { error: 'access_denied', state: params.state });
