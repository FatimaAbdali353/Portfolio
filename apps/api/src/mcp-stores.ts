import type {
  CodeTake,
  OAuthClient,
  OAuthStore,
  OAuthToken,
  ProposalStore,
} from '@portfolio/mcp-server';
import type { ConnectionRecord, ProposalRecord } from '@portfolio/types';
import { mcpChangeSchema } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

interface Result {
  data: unknown;
  error: { message: string } | null;
}
const unwrap = (result: Result): unknown => {
  if (result.error) throw new Error(`Database error: ${result.error.message}`);
  return result.data;
};

const clientRow = z.object({
  client_id: z.string(),
  client_name: z.string(),
  redirect_uris: z.array(z.string()),
  created_at: z.string(),
});
const codeRow = z.object({
  code_hash: z.string(),
  client_id: z.string(),
  redirect_uri: z.string(),
  code_challenge: z.string(),
  scope: z.string(),
  expires_at: z.string(),
  used_at: z.string().nullable(),
});
const tokenRow = z.object({
  token_hash: z.string(),
  kind: z.enum(['access', 'refresh']),
  client_id: z.string(),
  scope: z.string(),
  code_hash: z.string().nullable(),
  expires_at: z.string(),
  revoked_at: z.string().nullable(),
  last_used_at: z.string().nullable().optional(),
});

export function createSupabaseOAuthStore(url: string, serviceRoleKey: string): OAuthStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const toClient = (value: unknown): OAuthClient => {
    const r = clientRow.parse(value);
    return { clientId: r.client_id, clientName: r.client_name, redirectUris: r.redirect_uris };
  };
  return {
    async createClient({ clientName, redirectUris }) {
      const result: Result = await db
        .from('oauth_clients')
        .insert({ client_name: clientName, redirect_uris: redirectUris })
        .select('*')
        .single();
      return toClient(unwrap(result));
    },
    async getClient(clientId) {
      if (!z.uuid().safeParse(clientId).success) return null;
      const result: Result = await db
        .from('oauth_clients')
        .select('*')
        .eq('client_id', clientId)
        .maybeSingle();
      const data = unwrap(result);
      return data ? toClient(data) : null;
    },
    async countClients() {
      const { count, error } = await db
        .from('oauth_clients')
        .select('client_id', { count: 'exact', head: true });
      if (error) throw new Error(`Database error: ${error.message}`);
      return count ?? 0;
    },
    async saveCode(code) {
      unwrap(
        await db.from('oauth_codes').insert({
          code_hash: code.codeHash,
          client_id: code.clientId,
          redirect_uri: code.redirectUri,
          code_challenge: code.codeChallenge,
          scope: code.scope,
          expires_at: code.expiresAt,
        }),
      );
    },
    async takeCode(codeHash, now): Promise<CodeTake> {
      // One statement marks it used only if it was unused and still valid, so a code can never work twice.
      const claimed: Result = await db
        .from('oauth_codes')
        .update({ used_at: now.toISOString() })
        .eq('code_hash', codeHash)
        .is('used_at', null)
        .gt('expires_at', now.toISOString())
        .select('*');
      const rows = z.array(z.unknown()).parse(unwrap(claimed) ?? []);
      const first = rows[0];
      if (first) {
        const r = codeRow.parse(first);
        return {
          status: 'ok',
          code: {
            codeHash: r.code_hash,
            clientId: r.client_id,
            redirectUri: r.redirect_uri,
            codeChallenge: r.code_challenge,
            scope: r.scope,
            expiresAt: r.expires_at,
          },
        };
      }
      const existing: Result = await db
        .from('oauth_codes')
        .select('*')
        .eq('code_hash', codeHash)
        .maybeSingle();
      const data = unwrap(existing);
      if (!data) return { status: 'missing' };
      return codeRow.parse(data).used_at ? { status: 'used' } : { status: 'expired' };
    },
    async saveToken(token) {
      unwrap(
        await db.from('oauth_tokens').insert({
          token_hash: token.tokenHash,
          kind: token.kind,
          client_id: token.clientId,
          scope: token.scope,
          code_hash: token.codeHash,
          expires_at: token.expiresAt,
        }),
      );
    },
    async findToken(tokenHash): Promise<OAuthToken | null> {
      const result: Result = await db
        .from('oauth_tokens')
        .select('*')
        .eq('token_hash', tokenHash)
        .maybeSingle();
      const data = unwrap(result);
      if (!data) return null;
      const r = tokenRow.parse(data);
      return {
        tokenHash: r.token_hash,
        kind: r.kind,
        clientId: r.client_id,
        scope: r.scope,
        codeHash: r.code_hash,
        expiresAt: r.expires_at,
        revokedAt: r.revoked_at,
      };
    },
    async touchToken(tokenHash, now) {
      unwrap(
        await db
          .from('oauth_tokens')
          .update({ last_used_at: now.toISOString() })
          .eq('token_hash', tokenHash),
      );
    },
    async revokeToken(tokenHash) {
      unwrap(
        await db
          .from('oauth_tokens')
          .update({ revoked_at: new Date().toISOString() })
          .eq('token_hash', tokenHash)
          .is('revoked_at', null),
      );
    },
    async revokeByCode(codeHash) {
      unwrap(
        await db
          .from('oauth_tokens')
          .update({ revoked_at: new Date().toISOString() })
          .eq('code_hash', codeHash)
          .is('revoked_at', null),
      );
    },
    async deleteClient(clientId) {
      const result: Result = await db
        .from('oauth_clients')
        .delete()
        .eq('client_id', clientId)
        .select('client_id');
      return z.array(z.unknown()).parse(unwrap(result) ?? []).length > 0;
    },
    async listConnections(): Promise<ConnectionRecord[]> {
      const clients = z
        .array(clientRow)
        .parse(
          unwrap(
            await db.from('oauth_clients').select('*').order('created_at', { ascending: false }),
          ) ?? [],
        );
      const tokens = z
        .array(z.object({ client_id: z.string(), last_used_at: z.string().nullable() }))
        .parse(
          unwrap(
            await db.from('oauth_tokens').select('client_id, last_used_at').is('revoked_at', null),
          ) ?? [],
        );
      return clients.map((c) => ({
        clientId: c.client_id,
        clientName: c.client_name,
        connectedAt: c.created_at,
        lastUsedAt:
          tokens
            .filter((t) => t.client_id === c.client_id && t.last_used_at)
            .map((t) => t.last_used_at ?? '')
            .sort()
            .at(-1) ?? null,
      }));
    },
  };
}

const proposalRow = z.object({
  id: z.string(),
  prompt: z.string(),
  proposed_changes: z.unknown(),
  decision: z.enum(['pending', 'approved', 'rejected']),
  result: z.unknown(),
  error: z.string().nullable(),
  created_at: z.string(),
  decided_at: z.string().nullable(),
});
const toProposal = (value: unknown): ProposalRecord => {
  const r = proposalRow.parse(value);
  const changes = z.array(mcpChangeSchema).safeParse(r.proposed_changes);
  return {
    id: r.id,
    summary: r.prompt,
    changes: changes.success ? changes.data : [],
    decision: r.decision,
    result: (r.result ?? null) as ProposalRecord['result'],
    error: r.error,
    createdAt: r.created_at,
    decidedAt: r.decided_at,
  };
};

export function createSupabaseProposalStore(url: string, serviceRoleKey: string): ProposalStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async create({ summary, changes }) {
      const result: Result = await db
        .from('mcp_prompt_history')
        .insert({ prompt: summary, proposed_changes: changes })
        .select('*')
        .single();
      return toProposal(unwrap(result));
    },
    async list(limit, decision) {
      let query = db.from('mcp_prompt_history').select('*');
      if (decision) query = query.eq('decision', decision);
      const result: Result = await query.order('created_at', { ascending: false }).limit(limit);
      return z
        .array(z.unknown())
        .parse(unwrap(result) ?? [])
        .map(toProposal);
    },
    async get(id) {
      if (!z.uuid().safeParse(id).success) return null;
      const result: Result = await db
        .from('mcp_prompt_history')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      const data = unwrap(result);
      return data ? toProposal(data) : null;
    },
    async countPending() {
      const { count, error } = await db
        .from('mcp_prompt_history')
        .select('id', { count: 'exact', head: true })
        .eq('decision', 'pending');
      if (error) throw new Error(`Database error: ${error.message}`);
      return count ?? 0;
    },
    async decide(id, decision, { result, error }) {
      const updated: Result = await db
        .from('mcp_prompt_history')
        .update({ decision, result, error, decided_at: new Date().toISOString() })
        .eq('id', id)
        .eq('decision', 'pending')
        .select('*');
      const rows = z.array(z.unknown()).parse(unwrap(updated) ?? []);
      return rows[0] ? toProposal(rows[0]) : null;
    },
  };
}
