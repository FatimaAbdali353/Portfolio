import type {
  ConnectionRecord,
  McpChange,
  ProposalDecision,
  ProposalRecord,
} from '@portfolio/types';
import type {
  CodeTake,
  OAuthClient,
  OAuthCode,
  OAuthStore,
  OAuthToken,
  ProposalStore,
} from './deps';

/** In-memory copies of the storage, for tests. */
export function createMemoryOAuthStore(now: () => Date = () => new Date()): OAuthStore & {
  clients: Map<string, OAuthClient & { createdAt: string }>;
  codes: Map<string, OAuthCode & { usedAt: string | null }>;
  tokens: Map<string, OAuthToken & { lastUsedAt: string | null; createdAt: string }>;
} {
  const clients = new Map<string, OAuthClient & { createdAt: string }>();
  const codes = new Map<string, OAuthCode & { usedAt: string | null }>();
  const tokens = new Map<string, OAuthToken & { lastUsedAt: string | null; createdAt: string }>();
  let counter = 0;
  return {
    clients,
    codes,
    tokens,
    createClient({ clientName, redirectUris }) {
      counter += 1;
      const clientId = `30000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
      const client = { clientId, clientName, redirectUris, createdAt: now().toISOString() };
      clients.set(clientId, client);
      return Promise.resolve({ clientId, clientName, redirectUris });
    },
    getClient: (clientId) => Promise.resolve(clients.get(clientId) ?? null),
    countClients: () => Promise.resolve(clients.size),
    saveCode(code) {
      codes.set(code.codeHash, { ...code, usedAt: null });
      return Promise.resolve();
    },
    takeCode(codeHash, at): Promise<CodeTake> {
      const found = codes.get(codeHash);
      if (!found) return Promise.resolve({ status: 'missing' });
      if (found.usedAt) return Promise.resolve({ status: 'used' });
      if (new Date(found.expiresAt) <= at) return Promise.resolve({ status: 'expired' });
      found.usedAt = at.toISOString();
      return Promise.resolve({ status: 'ok', code: found });
    },
    saveToken(token) {
      tokens.set(token.tokenHash, {
        ...token,
        revokedAt: null,
        lastUsedAt: null,
        createdAt: now().toISOString(),
      });
      return Promise.resolve();
    },
    findToken: (hash) => Promise.resolve(tokens.get(hash) ?? null),
    touchToken(hash, at) {
      const t = tokens.get(hash);
      if (t) t.lastUsedAt = at.toISOString();
      return Promise.resolve();
    },
    revokeToken(hash) {
      const t = tokens.get(hash);
      if (t) t.revokedAt ??= now().toISOString();
      return Promise.resolve();
    },
    revokeByCode(codeHash) {
      for (const t of tokens.values())
        if (t.codeHash === codeHash) t.revokedAt ??= now().toISOString();
      return Promise.resolve();
    },
    deleteClient(clientId) {
      const existed = clients.delete(clientId);
      for (const [hash, t] of tokens) if (t.clientId === clientId) tokens.delete(hash);
      for (const [hash, c] of codes) if (c.clientId === clientId) codes.delete(hash);
      return Promise.resolve(existed);
    },
    listConnections(): Promise<ConnectionRecord[]> {
      return Promise.resolve(
        [...clients.values()].map((c) => {
          const mine = [...tokens.values()].filter(
            (t) => t.clientId === c.clientId && !t.revokedAt,
          );
          const used = mine
            .map((t) => t.lastUsedAt)
            .filter((v): v is string => v !== null)
            .sort();
          return {
            clientId: c.clientId,
            clientName: c.clientName,
            connectedAt: c.createdAt,
            lastUsedAt: used.at(-1) ?? null,
          };
        }),
      );
    },
  };
}

export function createMemoryProposalStore(now: () => Date = () => new Date()): ProposalStore {
  const rows = new Map<string, ProposalRecord>();
  let counter = 0;
  return {
    create({ summary, changes }) {
      counter += 1;
      const id = `40000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
      const record: ProposalRecord = {
        id,
        summary,
        changes: structuredClone<McpChange[]>(changes),
        decision: 'pending',
        result: null,
        error: null,
        createdAt: new Date(now().getTime() + counter).toISOString(),
        decidedAt: null,
      };
      rows.set(id, record);
      return Promise.resolve(record);
    },
    list: (limit, decision?: ProposalDecision) =>
      Promise.resolve(
        [...rows.values()]
          .filter((r) => !decision || r.decision === decision)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, limit),
      ),
    get: (id) => Promise.resolve(rows.get(id) ?? null),
    countPending: () =>
      Promise.resolve([...rows.values()].filter((r) => r.decision === 'pending').length),
    decide(id, decision, { result, error }) {
      const found = rows.get(id);
      if (found?.decision !== 'pending') return Promise.resolve(null);
      found.decision = decision;
      found.result = result;
      found.error = error;
      found.decidedAt = now().toISOString();
      return Promise.resolve(found);
    },
  };
}
