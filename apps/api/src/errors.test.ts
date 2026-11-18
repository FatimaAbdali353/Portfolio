/* eslint-disable @typescript-eslint/no-unsafe-member-access -- tests read untyped JSON response bodies */
import { describe, expect, it } from 'vitest';
import { json, setup } from './test-helpers';

const post = (h: ReturnType<typeof setup>, body: unknown) =>
  h.call('POST', '/api/errors', body, null);

describe('website error reports', () => {
  it('accepts a technical report from the public website without any login', async () => {
    const h = setup();
    const res = await post(h, { message: 'boom', stack: 'Error: boom\n  at x', page: '/projects' });
    expect(res.status).toBe(202);
    expect(h.ops.errorLogs).toEqual([
      { message: 'boom', stack: 'Error: boom\n  at x', page: '/projects' },
    ]);
  });

  it('keeps only the page path: query strings and fragments can hold personal data', async () => {
    const h = setup();
    await post(h, { message: 'x', page: '/contact?email=me@example.com#secret' });
    expect(h.ops.errorLogs[0]?.page).toBe('/contact');
  });

  it('rejects anything beyond the three technical fields', async () => {
    const h = setup();
    expect((await post(h, { message: 'x', email: 'me@example.com' })).status).toBe(400);
    expect((await post(h, { message: 'x', userAgent: 'Mozilla', context: {} })).status).toBe(400);
    expect(h.ops.errorLogs).toHaveLength(0);
  });

  it('rejects empty and oversized reports', async () => {
    const h = setup();
    expect((await post(h, { message: '' })).status).toBe(400);
    expect((await post(h, { message: 'x'.repeat(501) })).status).toBe(400);
    expect((await post(h, { message: 'x', stack: 'y'.repeat(4001) })).status).toBe(400);
    expect((await post(h, { message: 'x', page: '/'.repeat(201) })).status).toBe(400);
    expect((await post(h, 'not an object')).status).toBe(400);
  });

  it('is rate limited so it cannot be used to fill the database', async () => {
    const h = setup();
    const statuses: number[] = [];
    for (let i = 0; i < 12; i++) statuses.push((await post(h, { message: `m${i}` })).status);
    expect(statuses.slice(0, 10).every((s) => s === 202)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });

  it('never stores who sent it (no IP address, no user agent)', async () => {
    const h = setup();
    await h.app.request('/api/errors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': '203.0.113.7',
        'User-Agent': 'TestBrowser/1.0',
      },
      body: JSON.stringify({ message: 'x' }),
    });
    expect(JSON.stringify(h.ops.errorLogs)).not.toMatch(/203\.0\.113|TestBrowser/);
  });

  it('answers a structured error for bad input', async () => {
    const h = setup();
    const res = await post(h, { nope: true });
    expect((await json(res)).error.code).toBe('invalid_request');
  });
});
