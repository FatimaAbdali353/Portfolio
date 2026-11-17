import { appEnvSchema } from '@portfolio/types';
import { parseCsv } from '@portfolio/utils';
import { z } from 'zod';

const schema = z.object({
  APP_ENV: appEnvSchema.default('development'),
  API_PORT: z.coerce.number().int().positive().default(8787),
  CORS_ORIGINS: z.string().optional(),
});

export function loadEnv(source: Record<string, string | undefined> = process.env) {
  const parsed = schema.parse(source);
  return {
    appEnv: parsed.APP_ENV,
    port: parsed.API_PORT,
    corsOrigins: parseCsv(parsed.CORS_ORIGINS),
  };
}
export type Env = ReturnType<typeof loadEnv>;
