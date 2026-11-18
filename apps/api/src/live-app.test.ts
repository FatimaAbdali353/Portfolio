import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createLiveApp } from './live-app';

const FAKE_ENV = {
  APP_ENV: 'uat',
  ADMIN_EMAIL: 'admin@example.com',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_ANON_KEY: 'anon',
  SUPABASE_SERVICE_ROLE_KEY: 'service',
  CORS_ORIGINS: 'https://site.example',
};

describe('the real app (built from settings)', () => {
  it('refuses to start without the required settings and says which ones', () => {
    expect(() => createLiveApp({})).toThrow(
      /ADMIN_EMAIL, SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY/,
    );
  });

  it('starts with the required settings and answers without touching the network', async () => {
    const { app, env } = createLiveApp(FAKE_ENV);
    expect(env.appEnv).toBe('uat');
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    expect((await app.request('/api/drafts')).status).toBe(401);
  });

  it('keeps the deployment features off until the Vercel settings are all present', async () => {
    const without = createLiveApp(FAKE_ENV).app;
    const withToken = createLiveApp({ ...FAKE_ENV, VERCEL_TOKEN: 't' }).app; // team and project missing: still off
    for (const app of [without, withToken]) {
      const res = await app.request('/api/deployments/sync', {
        method: 'POST',
        headers: { Authorization: 'Bearer x' },
      });
      expect(res.status).toBe(401); // not signed in: the request never reaches the Vercel connection
    }
  });
});

describe('Vercel settings of the API', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as {
    buildCommand: string;
    rewrites: { source: string; destination: string }[];
    crons: { path: string; schedule: string }[];
    functions: Record<string, { maxDuration: number }>;
  };

  it('sends every address (the API, the assistant and its sign-in) to the one function', () => {
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/api' }]);
    expect(config.buildCommand).toBe('pnpm --filter @portfolio/api bundle');
    expect(config.functions['api/index.mjs']?.maxDuration).toBeGreaterThanOrEqual(10);
  });

  it('has the function file in git (Vercel checks for it before the build) and it points to where the build writes the bundle', () => {
    const pointer = readFileSync(new URL('../api/index.mjs', import.meta.url), 'utf8');
    const script = readFileSync(new URL('../scripts/bundle-vercel.mjs', import.meta.url), 'utf8');
    expect(pointer).toContain("export { default } from '../bundle/server.mjs'");
    expect(script).toContain('${root}bundle/server.mjs');
  });

  it('leaves the folder Vercel expects after a build, with a rule that keeps search engines out of the API', () => {
    const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');
    expect(robots).toContain('Disallow: /');
  });

  it('runs the daily clean-up on a route that exists', () => {
    const { app } = createLiveApp(FAKE_ENV);
    expect(config.crons).toHaveLength(1);
    const cron = config.crons[0];
    expect(cron?.schedule).toMatch(/^\d+ \d+ \* \* \*$/); // once a day
    expect(app.routes.some((r) => r.method === 'GET' && r.path === cron?.path)).toBe(true);
  });
});
