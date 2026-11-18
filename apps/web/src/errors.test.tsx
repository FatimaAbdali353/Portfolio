// @vitest-environment jsdom
import { PreferencesProvider } from '@portfolio/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './errors/ErrorBoundary';
import { buildReport, reportError, resetReportDedupe } from './errors/report';
import { stubBrowser } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  resetReportDedupe();
  stubBrowser();
  vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs caught render errors
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

let broken = true;
function Bomb() {
  if (broken) throw new Error('boom');
  return <p>all good</p>;
}
const renderBoundary = (key = '/projects') =>
  render(
    <PreferencesProvider>
      <MemoryRouter>
        <ErrorBoundary resetKey={key}>
          <Bomb />
        </ErrorBoundary>
      </MemoryRouter>
    </PreferencesProvider>,
  );

describe('ErrorBoundary and error page', () => {
  it('shows the friendly error page with Retry and Home instead of a blank screen', () => {
    broken = true;
    renderBoundary();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Something went wrong');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Back to Home' }).getAttribute('href')).toBe('/');
  });

  it('Retry shows the page again once the problem is gone', () => {
    broken = true;
    renderBoundary();
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('all good')).toBeTruthy();
  });

  it('speaks Arabic when Arabic is chosen', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    broken = true;
    renderBoundary();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('حدث خطأ ما');
    expect(screen.getByRole('button', { name: 'حاول مرة أخرى' })).toBeTruthy();
  });
});

describe('error reporting', () => {
  it('sends only technical details: message, stack and the page path', async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response(null, { status: 202 })));
    const ok = await reportError(new Error('boom'), '/projects', fetcher, 'https://api.test');
    expect(ok).toBe(true);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/api/errors');
    const body = JSON.parse(init.body as string) as Record<string, string>;
    expect(Object.keys(body).sort()).toEqual(['message', 'page', 'stack']);
    expect(body['page']).toBe('/projects');
    expect(init.credentials).toBeUndefined(); // no cookies or login details are sent
  });

  it('limits sizes', () => {
    const report = buildReport(new Error('x'.repeat(2000)), '/a'.repeat(500));
    expect(report.message.length).toBe(500);
    expect(report.page.length).toBe(200);
    expect((report.stack ?? '').length).toBeLessThanOrEqual(4000);
  });

  it('reports the same error on the same page only once in a while', async () => {
    const fetcher = vi.fn(() => Promise.resolve(new Response(null, { status: 202 })));
    const send = () => reportError(new Error('again'), '/skills', fetcher, 'https://api.test');
    expect(await send()).toBe(true);
    expect(await send()).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('does nothing without an API address, and never throws if sending fails', async () => {
    const fetcher = vi.fn(() => Promise.reject(new Error('offline')));
    expect(await reportError(new Error('a'), '/', fetcher, undefined)).toBe(false);
    expect(await reportError(new Error('b'), '/', fetcher, 'https://api.test')).toBe(false);
  });
});

describe('hosting config', () => {
  it('sends every address to the app, so refreshing /projects does not give a hosting 404', () => {
    const config = JSON.parse(
      readFileSync(join(process.cwd(), 'apps/web/vercel.json'), 'utf8'),
    ) as {
      rewrites: { source: string; destination: string }[];
    };
    expect(config.rewrites).toContainEqual({ source: '/(.*)', destination: '/index.html' });
  });

  it('checks for a newer CV every time, so a replaced CV reaches visitors at once instead of after a day', () => {
    const config = JSON.parse(
      readFileSync(join(process.cwd(), 'apps/web/vercel.json'), 'utf8'),
    ) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const rule = config.headers.find((h) => h.source === '/Fatima_Hasan_CV.pdf');
    expect(rule?.headers).toContainEqual({
      key: 'Cache-Control',
      value: 'public, max-age=0, must-revalidate',
    });
    const longCache = config.headers.filter((h) =>
      h.headers.some((x) => x.key === 'Cache-Control' && x.value.includes('max-age=86400')),
    );
    expect(longCache.some((h) => h.source.includes('Fatima_Hasan_CV'))).toBe(false);
  });
});
