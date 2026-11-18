import { createMemoryOAuthStore, createMemoryProposalStore } from '@portfolio/mcp-server';
import type { Auth } from './auth';
import { createApp } from './app';
import { loadEnv } from './env';
import { createMemoryStore } from './memory-store';
import { createMemoryAnalyticsStore } from './analytics';
import { createMemoryDeploymentStore } from './deployments-store';
import { createMemoryOpsStore } from './ops-store';
import { createMemoryStorage } from './storage';
import { createMemoryUploadStore } from './upload-store';
import type { VercelClient, VercelDeployment } from './vercel';
import { VercelError } from './vercel';

export const ADMIN = 'admin@example.com';
export const signedOutTokens = new Set<string>();
const fakeAuth: Auth = {
  login: (email, password) =>
    Promise.resolve(
      email === ADMIN && password === 'correct'
        ? { accessToken: 'admin-token', refreshToken: 'r', expiresIn: 3600 }
        : null,
    ),
  verify: (token) =>
    Promise.resolve(
      signedOutTokens.has(token)
        ? null
        : token === 'admin-token' || token === 'recovery-token'
          ? ADMIN
          : token === 'other-token'
            ? 'other@example.com'
            : null,
    ),
  sendPasswordReset: () => Promise.resolve(),
  updatePassword: (token, password) =>
    Promise.resolve(token === 'recovery-token' && !password.includes('weak')),
  signOut: (token) => {
    signedOutTokens.add(token);
    return Promise.resolve(true);
  },
};

/** A pretend Vercel: tests choose what it lists and see what it was asked to roll back. */
export function fakeVercel(initial: VercelDeployment[] = []) {
  const state = {
    list: initial,
    production: null as string | null,
    rollbacks: [] as string[],
    failNext: false,
  };
  const client: VercelClient = {
    listDeployments: () => Promise.resolve(state.list),
    productionDeploymentId: () => Promise.resolve(state.production),
    rollback(id) {
      if (state.failNext) return Promise.reject(new VercelError('Vercel said no'));
      state.rollbacks.push(id);
      state.production = id;
      return Promise.resolve();
    },
  };
  return { client, state };
}

export function setup(
  options: {
    cronSecret?: string;
    clock?: { now: Date };
    vercel?: VercelClient | null;
    webhookSecret?: string;
  } = {},
) {
  signedOutTokens.clear();
  const env = loadEnv({
    APP_ENV: 'uat',
    CORS_ORIGINS: 'http://localhost:5174',
    ADMIN_EMAIL: ADMIN,
    ...(options.cronSecret ? { CRON_SECRET: options.cronSecret } : {}),
    ...(options.webhookSecret ? { VERCEL_WEBHOOK_SECRET: options.webhookSecret } : {}),
  });
  const memory = createMemoryStorage();
  const clock = options.clock ?? { now: new Date() };
  const now = () => clock.now;
  const ops = createMemoryOpsStore(now);
  const oauth = createMemoryOAuthStore(now);
  const analytics = createMemoryAnalyticsStore();
  const proposals = createMemoryProposalStore(now);
  const app = createApp({
    env,
    store: createMemoryStore(),
    auth: fakeAuth,
    uploads: createMemoryUploadStore(now),
    storage: memory.adapter,
    ops,
    oauth,
    proposals,
    analytics,
    deployments: createMemoryDeploymentStore(),
    vercel: options.vercel ?? null,
    now,
  });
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
  return { app, call, files: memory.files, clock, ops, oauth, proposals, analytics };
}

export const t = (en: string, ar: string) => ({ en, ar });
export const validProject = {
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
export const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped test JSON
