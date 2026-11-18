import { serve } from '@hono/node-server';
import { createLiveApp } from './live-app';

const { app, env } = createLiveApp();

serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`API (${env.appEnv}) listening on http://localhost:${info.port}  docs: /api/docs`);
});
