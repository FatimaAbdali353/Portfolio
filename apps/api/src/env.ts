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
  // Deliberately NOT called VERCEL_PROJECT_ID: Vercel fills that name itself with the ID of the project the code runs in
  // (the API), which would silently point the Deployments page at the wrong project.
  WEBSITE_PROJECT_ID: z.string().min(1).optional(),
  VERCEL_WEBHOOK_SECRET: z.string().min(16).optional(),
  API_PUBLIC_URL: z.url().optional(),
  ADMIN_APP_URL: z.url().optional(),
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
    /** The Vercel project of the WEBSITE (its versions are listed and rolled back), not the API's own project. */
    vercelProjectId: parsed.WEBSITE_PROJECT_ID,
    vercelWebhookSecret: parsed.VERCEL_WEBHOOK_SECRET,
    /** Public address of this API, used in the AI assistant's sign-in metadata. Taken from the request when not set. */
    apiPublicUrl: parsed.API_PUBLIC_URL,
    /** Address of the dashboard, where the owner approves AI assistant connections. */
    adminAppUrl: parsed.ADMIN_APP_URL ?? 'http://localhost:5174',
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
