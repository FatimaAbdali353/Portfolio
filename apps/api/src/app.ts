import type { HealthResponse } from '@portfolio/types';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { Env } from './env';

export function createApp(env: Env) {
  const app = new Hono();

  // Explicit allow-list only; never a wildcard.
  app.use('/api/*', cors({ origin: env.corsOrigins }));

  app.get('/api/health', (c) => {
    const body: HealthResponse = {
      status: 'ok',
      env: env.appEnv,
      time: new Date().toISOString(),
    };
    return c.json(body);
  });

  app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Route not found' } }, 404));

  return app;
}
