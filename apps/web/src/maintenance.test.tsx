// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './layout/AppShell';
import { renderAt, stubBrowser } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const t = (en: string, ar = '') => ({ en, ar });
const setting = (id: string, data: Record<string, unknown>) => ({
  id,
  sortOrder: 0,
  media: [],
  data,
});
const serve = (settings: unknown[]) =>
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify({ items: /site_setting/.test(url) ? settings : [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
const name = setting('n', { key: 'display_name', value: t('Fatima Hasan', 'فاطمة حسن') });

describe('maintenance mode', () => {
  it('replaces the whole website with the maintenance page, without the menu, and asks search engines not to index it', async () => {
    serve([
      name,
      setting('m', {
        key: 'maintenance',
        enabled: true,
        value: t('Back at noon', 'نعود عند الظهر'),
      }),
    ]);
    renderAt('/projects', <AppShell />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'We will be back soon' }),
    ).toBeTruthy();
    expect(screen.getByText('Back at noon')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull(); // no footer either
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    await waitFor(() => {
      expect(document.title).toBe('We will be back soon · Fatima Hasan | Portfolio');
    });
  });

  it('uses the built-in message when the owner wrote none, and never shows the other language', async () => {
    serve([setting('m', { key: 'maintenance', enabled: true, value: t('English only') })]);
    renderAt('/', <AppShell />, 'ar');
    expect(await screen.findByRole('heading', { level: 1, name: 'سنعود قريبًا' })).toBeTruthy();
    expect(screen.queryByText('English only')).toBeNull();
    expect(
      screen.getByText('يجري تحديث الموقع حاليًا. يرجى المحاولة مرة أخرى بعد قليل.'),
    ).toBeTruthy();
  });

  it('works with no message at all', async () => {
    serve([setting('m', { key: 'maintenance', enabled: true })]);
    renderAt('/', <AppShell />);
    expect(await screen.findByText(/being updated/)).toBeTruthy();
  });

  it('keeps theme, palette and language controls available', async () => {
    serve([setting('m', { key: 'maintenance', enabled: true })]);
    renderAt('/', <AppShell />);
    await screen.findByRole('heading', { level: 1, name: 'We will be back soon' });
    expect(screen.getByRole('button', { name: /Color palette/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'العربية' })).toBeTruthy();
  });

  it('shows the normal website while maintenance is off', async () => {
    serve([name, setting('m', { key: 'maintenance', enabled: false })]);
    renderAt('/about', <AppShell />);
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeTruthy();
    expect(screen.queryByText('We will be back soon')).toBeNull();
  });

  it('never hides the website just because the settings could not be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    renderAt('/about', <AppShell />);
    expect(await screen.findByRole('heading', { level: 1, name: 'About' })).toBeTruthy();
    expect(screen.queryByText('We will be back soon')).toBeNull();
  });
});
