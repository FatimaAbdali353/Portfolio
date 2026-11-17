import { healthResponseSchema } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';
import { loadEnv } from './env';

const app = createApp(loadEnv({ APP_ENV: 'uat', CORS_ORIGINS: 'http://localhost:5173' }));

describe('api', () => {
  it('GET /api/health returns a valid payload', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(await res.json());
    expect(body.env).toBe('uat');
  });

  it('unknown routes return a structured 404', async () => {
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: 'not_found', message: 'Route not found' } });
  });

  it('rejects unlisted CORS origins', async () => {
    const res = await app.request('/api/health', { headers: { Origin: 'https://evil.example' } });
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('rejects invalid environment values', () => {
    expect(() => loadEnv({ APP_ENV: 'staging' })).toThrow();
  });
});
