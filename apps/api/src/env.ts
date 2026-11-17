import { appEnvSchema } from '@portfolio/types';
import { parseCsv } from '@portfolio/utils';
import { z } from 'zod';

const schema = z.object({
  APP_ENV: appEnvSchema.default('development'),
  API_PORT: z.coerce.number().int().positive().default(8787),
  CORS_ORIGINS: z.string().optional(),
  ADMIN_EMAIL: z.email().optional(),
  SUPABASE_URL: z.url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  PASSWORD_RESET_REDIRECT_URL: z.url().optional(),
  CRON_SECRET: z.string().min(32).optional(),
  VERCEL_TOKEN: z.string().min(1).optional(),
  VERCEL_TEAM_ID: z.string().min(1).optional(),
  VERCEL_PROJECT_ID: z.string().min(1).optional(),
  VERCEL_WEBHOOK_SECRET: z.string().min(16).optional(),
});

export function loadEnv(source: Record<string, string | undefined> = process.env) {
  // Blank values in .env (KEY=) mean "not set".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const parsed = schema.parse(cleaned);
  return {
    appEnv: parsed.APP_ENV,
    port: parsed.API_PORT,
    corsOrigins: parseCsv(parsed.CORS_ORIGINS),
    adminEmail: parsed.ADMIN_EMAIL?.toLowerCase(),
    supabaseUrl: parsed.SUPABASE_URL,
    supabaseAnonKey: parsed.SUPABASE_ANON_KEY,
    supabaseServiceRoleKey: parsed.SUPABASE_SERVICE_ROLE_KEY,
    passwordResetRedirectUrl: parsed.PASSWORD_RESET_REDIRECT_URL,
    cronSecret: parsed.CRON_SECRET,
    vercelToken: parsed.VERCEL_TOKEN,
    vercelTeamId: parsed.VERCEL_TEAM_ID,
    vercelProjectId: parsed.VERCEL_PROJECT_ID,
    vercelWebhookSecret: parsed.VERCEL_WEBHOOK_SECRET,
  };
}
export type Env = ReturnType<typeof loadEnv>;

/** Settings the real server cannot run without. Tests do not need them. */
export function requireServerEnv(env: Env) {
  const { adminEmail, supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey } = env;
  if (!adminEmail || !supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
    throw new Error(
      'Missing required settings. Set ADMIN_EMAIL, SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env',
    );
  }
  return { adminEmail, supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey };
}
