import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { rateLimit } from './rate-limit';

const app = () => {
  const a = new Hono();
  a.use('*', rateLimit('t', 2, 60_000));
  a.get('/', (c) => c.text('ok'));
  return a;
};
const hit = (a: Hono, headers: Record<string, string>) => a.request('/', { headers });

describe('rate limit client address', () => {
  it('counts a caller by the address the platform sets, so changing x-forwarded-for does not give a fresh allowance', async () => {
    const a = app();
    const platform = { 'x-vercel-forwarded-for': '203.0.113.7' };
    expect((await hit(a, { ...platform, 'x-forwarded-for': '1.1.1.1' })).status).toBe(200);
    expect((await hit(a, { ...platform, 'x-forwarded-for': '2.2.2.2' })).status).toBe(200);
    expect((await hit(a, { ...platform, 'x-forwarded-for': '3.3.3.3' })).status).toBe(429);
  });

  it('keeps different callers apart', async () => {
    const a = app();
    for (let i = 0; i < 3; i++) await hit(a, { 'x-vercel-forwarded-for': '203.0.113.7' });
    expect((await hit(a, { 'x-vercel-forwarded-for': '198.51.100.9' })).status).toBe(200);
  });

  it('uses x-real-ip next, and the first x-forwarded-for entry only as the last fallback', async () => {
    const a = app();
    await hit(a, { 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1' });
    await hit(a, { 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '2.2.2.2' });
    expect(
      (await hit(a, { 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '3.3.3.3' })).status,
    ).toBe(429);
    const b = app();
    await hit(b, { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' });
    await hit(b, { 'x-forwarded-for': '9.9.9.9' });
    expect((await hit(b, { 'x-forwarded-for': '9.9.9.9, 10.0.0.2' })).status).toBe(429);
  });
});
