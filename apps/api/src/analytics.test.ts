/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call -- tests read untyped JSON response bodies */
import { describe, expect, it } from 'vitest';
import { fillDays, looksLikeBot, normalizePath, referrerHostOf } from './analytics';
import { json, setup } from './test-helpers';

const BROWSER =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const view = { path: '/projects', locale: 'en', device: 'desktop' };
const send = (ctx: ReturnType<typeof setup>, body: unknown, headers: Record<string, string> = {}) =>
  ctx.app.request('/api/analytics/pageview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': BROWSER, ...headers },
    body: JSON.stringify(body),
  });

describe('helpers', () => {
  it('counts only the known pages, without query, fragment or trailing slash', () => {
    expect(normalizePath('/projects/')).toBe('/projects');
    expect(normalizePath('/about?utm=x#top')).toBe('/about');
    expect(normalizePath('/')).toBe('/');
    expect(normalizePath('/projects/secret-id-123')).toBe('/other');
    expect(normalizePath('/other')).toBe('/other');
    expect(normalizePath('/<script>')).toBe('/other');
  });
  it('keeps only the name of the site a visitor came from', () => {
    expect(referrerHostOf('https://www.Google.com/search?q=private+words', [])).toBe('google.com');
    expect(referrerHostOf('https://l.facebook.com/l.php?u=x', [])).toBe('l.facebook.com');
    expect(referrerHostOf('https://fatima.example/about', ['fatima.example'])).toBeNull(); // the website itself
    expect(referrerHostOf('http://localhost:5173/', [])).toBeNull();
    expect(referrerHostOf('javascript:alert(1)', [])).toBeNull();
    expect(referrerHostOf('not a url', [])).toBeNull();
    expect(referrerHostOf(undefined, [])).toBeNull();
  });
  it('recognizes robots and missing browser names', () => {
    expect(looksLikeBot('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true);
    expect(looksLikeBot('HeadlessChrome/120')).toBe(true);
    expect(looksLikeBot(undefined)).toBe(true);
    expect(looksLikeBot(BROWSER)).toBe(false);
  });
  it('fills days without views with zero, oldest first', () => {
    const today = new Date('2026-03-10T12:00:00Z');
    expect(fillDays([{ date: '2026-03-09', count: 4 }], 3, today)).toEqual([
      { date: '2026-03-08', count: 0 },
      { date: '2026-03-09', count: 4 },
      { date: '2026-03-10', count: 0 },
    ]);
  });
});

describe('counting a page view', () => {
  it('answers 204 and stores only the page, language, device and the referring site name', async () => {
    const ctx = setup();
    const res = await send(ctx, { ...view, referrer: 'https://www.google.com/search?q=secret' });
    expect(res.status).toBe(204);
    expect(ctx.analytics.rows).toHaveLength(1);
    expect(ctx.analytics.rows[0]).toMatchObject({
      path: '/projects',
      locale: 'en',
      device: 'desktop',
      referrerHost: 'google.com',
    });
    // nothing that could identify anyone is in the stored row
    expect(Object.keys(ctx.analytics.rows[0] ?? {}).sort()).toEqual([
      'day',
      'device',
      'locale',
      'path',
      'referrerHost',
    ]);
  });

  it('does not count visitors who asked not to be tracked, nor robots, and still answers the same', async () => {
    const ctx = setup();
    expect((await send(ctx, view, { DNT: '1' })).status).toBe(204);
    expect((await send(ctx, view, { 'Sec-GPC': '1' })).status).toBe(204);
    expect((await send(ctx, view, { 'User-Agent': 'Googlebot/2.1' })).status).toBe(204);
    expect(ctx.analytics.rows).toHaveLength(0);
    expect((await send(ctx, view, { DNT: '0' })).status).toBe(204);
    expect(ctx.analytics.rows).toHaveLength(1);
  });

  it('counts unknown pages as "/other" and ignores the website\'s own address as a referrer', async () => {
    const ctx = setup();
    await send(ctx, { ...view, path: '/projects/abc-secret', referrer: 'http://localhost:5174/x' });
    expect(ctx.analytics.rows[0]).toMatchObject({ path: '/other', referrerHost: null });
  });

  it('refuses malformed or extra input without storing anything', async () => {
    const ctx = setup();
    for (const bad of [
      {},
      { ...view, locale: 'fr' },
      { ...view, device: 'tv' },
      { ...view, path: '' },
      { ...view, extra: 'ip' },
      { ...view, referrer: 'x'.repeat(501) },
      'nope',
    ]) {
      expect((await send(ctx, bad)).status, JSON.stringify(bad)).toBe(400);
    }
    expect(ctx.analytics.rows).toHaveLength(0);
  });

  it('is rate limited', async () => {
    const ctx = setup();
    let last = 204;
    for (let i = 0; i < 125; i++) last = (await send(ctx, view)).status;
    expect(last).toBe(429);
  });

  it('never fails the website when counting is broken', async () => {
    const ctx = setup();
    ctx.analytics.record = () => Promise.reject(new Error('database down'));
    expect((await send(ctx, view)).status).toBe(204);
  });
});

describe('the visitor summary', () => {
  it('is only for the administrator', async () => {
    const ctx = setup();
    expect((await ctx.call('GET', '/api/analytics', undefined, null)).status).toBe(401);
    expect((await ctx.call('GET', '/api/analytics', undefined, 'other-token')).status).toBe(403);
  });

  it('adds everything up for the chosen number of days, with zero-view days included', async () => {
    const clock = { now: new Date('2026-03-10T12:00:00Z') };
    const ctx = setup({ clock });
    await send(ctx, { ...view, referrer: 'https://google.com/' });
    await send(ctx, { ...view, locale: 'ar', device: 'mobile', referrer: 'https://google.com/' });
    await send(ctx, {
      path: '/about',
      locale: 'en',
      device: 'desktop',
      referrer: 'https://linkedin.com/',
    });
    clock.now = new Date('2026-03-08T12:00:00Z');
    await send(ctx, { path: '/', locale: 'en', device: 'tablet' });
    clock.now = new Date('2026-03-10T12:00:00Z');
    const week = await json(await ctx.call('GET', '/api/analytics?days=7'));
    expect(week.total).toBe(4);
    expect(week.perDay).toHaveLength(7);
    expect(week.perDay.at(-1)).toEqual({ date: '2026-03-10', count: 3 });
    expect(week.perDay.find((d: { date: string }) => d.date === '2026-03-09').count).toBe(0);
    expect(week.topPages[0]).toEqual({ path: '/projects', count: 2 });
    expect(week.referrers).toEqual([
      { host: 'google.com', count: 2 },
      { host: 'linkedin.com', count: 1 },
    ]);
    expect(week.locales).toEqual([
      { locale: 'en', count: 3 },
      { locale: 'ar', count: 1 },
    ]);
    expect(week.devices[0]).toEqual({ device: 'desktop', count: 2 });
    const today = await json(await ctx.call('GET', '/api/analytics?days=1'));
    expect(today.total).toBe(3); // the view from two days ago is outside the range
  });

  it('is empty (not an error) before the first visit, and rejects a bad range', async () => {
    const ctx = setup();
    const empty = await json(await ctx.call('GET', '/api/analytics'));
    expect(empty).toMatchObject({ days: 30, total: 0, topPages: [], referrers: [] });
    expect(empty.perDay).toHaveLength(30);
    for (const bad of ['0', '401', 'abc'])
      expect((await ctx.call('GET', `/api/analytics?days=${bad}`)).status).toBe(400);
  });
});
