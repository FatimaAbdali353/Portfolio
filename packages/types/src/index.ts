import { z } from 'zod';

export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export const PALETTES = ['purple-pink', 'amber-orange'] as const;
export type Palette = (typeof PALETTES)[number];

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const appEnvSchema = z.enum(['development', 'uat', 'production']);
export type AppEnv = z.infer<typeof appEnvSchema>;

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
  env: appEnvSchema,
  time: z.string(),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export * from './analytics';
export * from './content';
export * from './deployments';
export * from './mcp';
export * from './uploads';
export * from './notifications';
export * from './public';
