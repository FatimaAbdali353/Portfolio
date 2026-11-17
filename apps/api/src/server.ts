import { serve } from '@hono/node-server';
import { createApp } from './app';
import { loadEnv } from './env';

const env = loadEnv();
serve({ fetch: createApp(env).fetch, port: env.port }, (info) => {
  console.log(`API (${env.appEnv}) listening on http://localhost:${info.port}`);
});
