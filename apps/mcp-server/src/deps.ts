import type { MiddlewareHandler } from 'hono';
import type {
  ConnectionRecord,
  ContentEntry,
  ContentType,
  McpChange,
  McpScope,
  ProposalDecision,
  ProposalRecord,
} from '@portfolio/types';

/** The part of the content store the assistant uses. It can only READ content. */
export interface McpContentStore {
  list(type?: ContentType): Promise<ContentEntry[]>;
  get(id: string): Promise<ContentEntry | null>;
}

export interface OAuthClient {
  clientId: string;
  clientName: string;
  redirectUris: string[];
}

export interface OAuthCode {
  codeHash: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
  expiresAt: string;
}

export interface OAuthToken {
  tokenHash: string;
  kind: 'access' | 'refresh';
  clientId: string;
  scope: string;
  codeHash: string | null;
  expiresAt: string;
  revokedAt: string | null;
}

export type CodeTake =
  { status: 'ok'; code: OAuthCode } | { status: 'used' | 'expired' | 'missing' };

/** Storage for the sign-in of AI assistants. Secrets are only ever kept as SHA-256 hashes. */
export interface OAuthStore {
  createClient(input: { clientName: string; redirectUris: string[] }): Promise<OAuthClient>;
  getClient(clientId: string): Promise<OAuthClient | null>;
  countClients(): Promise<number>;
  saveCode(code: OAuthCode): Promise<void>;
  /** Marks the code as used in one step, so it can never be used twice. */
  takeCode(codeHash: string, now: Date): Promise<CodeTake>;
  saveToken(token: Omit<OAuthToken, 'revokedAt'>): Promise<void>;
  findToken(tokenHash: string): Promise<OAuthToken | null>;
  touchToken(tokenHash: string, now: Date): Promise<void>;
  revokeToken(tokenHash: string): Promise<void>;
  /** Revokes every token that came from one authorization code (used when a code is replayed). */
  revokeByCode(codeHash: string): Promise<void>;
  /** Disconnects an application: deletes it and all its tokens. */
  deleteClient(clientId: string): Promise<boolean>;
  listConnections(): Promise<ConnectionRecord[]>;
}

export interface ProposalStore {
  create(input: { summary: string; changes: McpChange[] }): Promise<ProposalRecord>;
  list(limit: number, decision?: ProposalDecision): Promise<ProposalRecord[]>;
  get(id: string): Promise<ProposalRecord | null>;
  countPending(): Promise<number>;
  /** Only works while the proposal is still pending; returns null otherwise. */
  decide(
    id: string,
    decision: 'approved' | 'rejected',
    outcome: { result: ProposalRecord['result']; error: string | null },
  ): Promise<ProposalRecord | null>;
}

export interface McpDeps {
  content: McpContentStore;
  oauth: OAuthStore;
  proposals: ProposalStore;
  /** Tells the owner something happened (a notification in the dashboard). */
  notify: (title: string, body?: string) => Promise<void>;
  /** The public address of this server, e.g. https://api.example.com (no trailing slash). Taken from the request when not set. */
  publicUrl: string | undefined;
  /** The dashboard address, where the owner approves new connections. */
  adminUrl: string;
  now?: () => Date;
  /** Optional request limiter supplied by the API (name, maximum, window in milliseconds). */
  rateLimit?: (name: string, max: number, windowMs: number) => MiddlewareHandler;
}

export const ALL_SCOPES: readonly McpScope[] = ['content:read', 'content:propose'];
