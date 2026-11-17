import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createSupabaseAuth } from './auth';
import { loadEnv, requireServerEnv } from './env';
import { createSupabaseAnalyticsStore } from './analytics';
import { createSupabaseDeploymentStore } from './deployments-store';
import { createSupabaseOAuthStore, createSupabaseProposalStore } from './mcp-stores';
import { createSupabaseOpsStore } from './ops-store';
import { createSupabaseStorage } from './storage';
import { createSupabaseStore } from './supabase-store';
import { createSupabaseUploadStore } from './upload-store';
import { createVercelClient } from './vercel';

const env = loadEnv();
const required = requireServerEnv(env);
const app = createApp({
  env,
  store: createSupabaseStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  uploads: createSupabaseUploadStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  storage: createSupabaseStorage(required.supabaseUrl, required.supabaseServiceRoleKey),
  ops: createSupabaseOpsStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  oauth: createSupabaseOAuthStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  proposals: createSupabaseProposalStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  analytics: createSupabaseAnalyticsStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  deployments: createSupabaseDeploymentStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  vercel:
    env.vercelToken && env.vercelTeamId && env.vercelProjectId
      ? createVercelClient({
          token: env.vercelToken,
          teamId: env.vercelTeamId,
          projectId: env.vercelProjectId,
        })
      : null,
  auth: createSupabaseAuth(
    required.supabaseUrl,
    required.supabaseAnonKey,
    env.passwordResetRedirectUrl,
  ),
});

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`API (${env.appEnv}) listening on http://localhost:${info.port}  docs: /api/docs`);
});
