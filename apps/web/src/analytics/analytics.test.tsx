// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../layout/AppShell';
import { renderAt, stubBrowser } from '../test-utils';
import { deviceClass, sendPageView, shouldTrack } from './track';

const ok = {
  dev: false,
  disabled: false,
  doNotTrack: null,
  globalPrivacyControl: undefined,
  webdriver: false,
} as const;

describe('when counting happens', () => {
  it('counts ordinary visits', () => {
    expect(shouldTrack(ok)).toBe(true);
  });
  it('never counts development, switched-off builds, robots, or visitors who asked not to be tracked', () => {
    expect(shouldTrack({ ...ok, dev: true })).toBe(false);
    expect(shouldTrack({ ...ok, disabled: true })).toBe(false);
    expect(shouldTrack({ ...ok, doNotTrack: '1' })).toBe(false);
    expect(shouldTrack({ ...ok, doNotTrack: 'yes' })).toBe(false);
    expect(shouldTrack({ ...ok, globalPrivacyControl: true })).toBe(false);
    expect(shouldTrack({ ...ok, webdriver: true })).toBe(false);
    expect(shouldTrack({ ...ok, doNotTrack: '0' })).toBe(true);
  });
  it('groups devices by window width', () => {
    expect([360, 639, 640, 1023, 1024, 1920].map(deviceClass)).toEqual([
      'mobile',
      'mobile',
      'tablet',
      'tablet',
      'desktop',
      'desktop',
    ]);
  });
});

const bodyOf = (init: RequestInit | undefined): unknown =>
  JSON.parse(typeof init?.body === 'string' ? init.body : '{}');

describe('what is sent', () => {
  it('sends only the page, language, device and referrer, with no cookies and nothing stored', () => {
    vi.stubEnv('VITE_API_URL', '');
    const sent: { url: string; init: RequestInit | undefined }[] = [];
    const fetcher: typeof fetch = (url, init) => {
      sent.push({ url: typeof url === 'string' ? url : 'other', init });
      return Promise.resolve(new Response(null, { status: 204 }));
    };
    sendPageView(
      {
        path: '/projects',
        locale: 'ar',
        width: 1400,
        referrer: 'https://www.google.com/search?q=x',
      },
      fetcher,
    );
    expect(sent[0]?.url).toBe('/api/analytics/pageview');
    expect(sent[0]?.init?.credentials).toBe('omit');
    expect(sent[0]?.init?.keepalive).toBe(true);
    expect(bodyOf(sent[0]?.init)).toEqual({
      path: '/projects',
      locale: 'ar',
      device: 'desktop',
      referrer: 'https://www.google.com/search?q=x',
    });
  });
  it('leaves the referrer out when there is none, and never fails the page', () => {
    const sent: (RequestInit | undefined)[] = [];
    const fetcher: typeof fetch = (_url, init) => {
      sent.push(init);
      return Promise.reject(new Error('offline'));
    };
    sendPageView({ path: '/', locale: 'en', width: 400, referrer: '' }, fetcher);
    expect(bodyOf(sent[0])).toEqual({ path: '/', locale: 'en', device: 'mobile' });
  });
});

describe('in the website', () => {
  const views = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => typeof url === 'string' && url.includes('/analytics/pageview'))
      .map(([, init]) => bodyOf(init) as Record<string, unknown>);
  const serve = (settings: unknown[] = []) =>
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('/analytics/')
            ? new Response(null, { status: 204 })
            : new Response(JSON.stringify({ items: /site_setting/.test(url) ? settings : [] }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }),
        ),
      ),
    );
  beforeEach(() => {
    localStorage.clear();
    stubBrowser();
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_APP_ENV', 'production');
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('counts the first page and each later page once, and nothing is stored in the browser', async () => {
    serve();
    renderAt('/about', <AppShell />);
    await waitFor(() => {
      expect(views()).toHaveLength(1);
    });
    expect(views()[0]).toMatchObject({ path: '/about', locale: 'en' });
    fireEvent.click(screen.getAllByRole('link', { name: 'Skills' })[0] as HTMLElement);
    await waitFor(() => {
      expect(views()).toHaveLength(2);
    });
    expect(views()[1]).toMatchObject({ path: '/skills' });
    expect(views()[1]).not.toHaveProperty('referrer'); // only the first view of a visit may carry it
    expect(localStorage.length).toBe(0); // no visitor id, no cookie-like storage
  });

  it('does not count in development or for visitors who opted out', async () => {
    serve();
    vi.stubEnv('DEV', true);
    renderAt('/about', <AppShell />);
    await screen.findByRole('heading', { level: 1 });
    expect(views()).toHaveLength(0);
    cleanup();
    vi.stubEnv('DEV', false);
    Object.defineProperty(navigator, 'doNotTrack', { value: '1', configurable: true });
    renderAt('/about', <AppShell />);
    await screen.findByRole('heading', { level: 1 });
    expect(views()).toHaveLength(0);
    Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
  });

  it('does not count testing builds, because they share the database with the live site', async () => {
    serve();
    vi.stubEnv('VITE_APP_ENV', 'uat');
    renderAt('/about', <AppShell />);
    await screen.findByRole('heading', { level: 1 });
    expect(views()).toHaveLength(0);
    cleanup();
    vi.stubEnv('VITE_APP_ENV', '');
    renderAt('/about', <AppShell />);
    await screen.findByRole('heading', { level: 1 });
    expect(views()).toHaveLength(0);
  });

  it('does not count the maintenance page', async () => {
    serve([{ id: 'm', sortOrder: 0, media: [], data: { key: 'maintenance', enabled: true } }]);
    renderAt('/', <AppShell />);
    await screen.findByRole('heading', { level: 1, name: 'We will be back soon' });
    expect(views()).toHaveLength(0);
  });
});
