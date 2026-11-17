import { serve } from '@hono/node-server';
import { createApp } from './app';
import { createSupabaseAuth } from './auth';
import { loadEnv, requireServerEnv } from './env';
import { createSupabaseOpsStore } from './ops-store';
import { createSupabaseStorage } from './storage';
import { createSupabaseStore } from './supabase-store';
import { createSupabaseUploadStore } from './upload-store';

const env = loadEnv();
const required = requireServerEnv(env);
const app = createApp({
  env,
  store: createSupabaseStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  uploads: createSupabaseUploadStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  storage: createSupabaseStorage(required.supabaseUrl, required.supabaseServiceRoleKey),
  ops: createSupabaseOpsStore(required.supabaseUrl, required.supabaseServiceRoleKey),
  auth: createSupabaseAuth(
    required.supabaseUrl,
    required.supabaseAnonKey,
    env.passwordResetRedirectUrl,
  ),
});

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`API (${env.appEnv}) listening on http://localhost:${info.port}  docs: /api/docs`);
});
