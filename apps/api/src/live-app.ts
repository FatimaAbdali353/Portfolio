import { createApp } from './app';
import { createSupabaseAnalyticsStore } from './analytics';
import { createSupabaseAuth } from './auth';
import { createSupabaseDeploymentStore } from './deployments-store';
import { loadEnv, requireServerEnv } from './env';
import { createSupabaseOAuthStore, createSupabaseProposalStore } from './mcp-stores';
import { createSupabaseOpsStore } from './ops-store';
import { createSupabaseStorage } from './storage';
import { createSupabaseStore } from './supabase-store';
import { createSupabaseUploadStore } from './upload-store';
import { createVercelClient } from './vercel';

/**
 * The real API (Supabase and, when configured, Vercel), built from environment settings.
 * Used by the local server and by the Vercel function. Throws a clear message when a required setting is missing.
 */
export function createLiveApp(source: Record<string, string | undefined> = process.env) {
  const env = loadEnv(source);
  const required = requireServerEnv(env);
  const { supabaseUrl: url, supabaseServiceRoleKey: key } = required;
  const app = createApp({
    env,
    store: createSupabaseStore(url, key),
    uploads: createSupabaseUploadStore(url, key),
    storage: createSupabaseStorage(url, key),
    ops: createSupabaseOpsStore(url, key),
    oauth: createSupabaseOAuthStore(url, key),
    proposals: createSupabaseProposalStore(url, key),
    analytics: createSupabaseAnalyticsStore(url, key),
    deployments: createSupabaseDeploymentStore(url, key),
    vercel:
      env.vercelToken && env.vercelTeamId && env.vercelProjectId
        ? createVercelClient({
            token: env.vercelToken,
            teamId: env.vercelTeamId,
            projectId: env.vercelProjectId,
          })
        : null,
    auth: createSupabaseAuth(url, required.supabaseAnonKey, env.passwordResetRedirectUrl),
  });
  return { app, env };
}
