// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RotatingTitle } from './components/RotatingTitle';
import { HomePage } from './pages/HomePage';
import { MemoryRouter } from 'react-router';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const t = (en: string, ar = '') => ({ en, ar });
const setting = (id: string, data: Record<string, unknown>) => ({
  id,
  sortOrder: 0,
  media: [],
  data,
});
const settings = [
  setting('1', { key: 'display_name', value: t('Fatima Hasan') }),
  setting('2', { key: 'hero_intro', value: t('I build things.') }),
  setting('3', {
    key: 'hero_titles',
    values: [t('Software Developer', 'مطورة برمجيات'), t('React Developer')],
  }),
];
const load = (items: unknown[]) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ items }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
  render(
    withProviders(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    ),
  );
};

describe('HomePage', () => {
  it('shows the name, intro, first title, the portrait and the two buttons', async () => {
    load(settings);
    expect(await screen.findByText('I build things.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Fatima Hasan' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Portrait of Fatima Hasan' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View projects' }).getAttribute('href')).toBe(
      '/projects',
    );
    expect(screen.getByRole('link', { name: 'Contact me' }).getAttribute('href')).toBe('/contact');
    expect(screen.getByText('Software Developer, React Developer')).toBeTruthy(); // read out once, in full
  });

  it('puts the name in the browser title', async () => {
    load(settings);
    await screen.findByRole('heading', { level: 1 });
    expect(document.title).toBe('Fatima Hasan | Portfolio');
  });

  it('keeps showing the built-in name before settings arrive', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    );
    render(
      withProviders(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>,
      ),
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Fatima Hasan');
  });

  it('in Arabic: shows one clear note for the missing intro, and only the titles that have Arabic', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    load(settings);
    expect((await screen.findAllByText('مطورة برمجيات')).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1, name: 'Fatima Hasan' })).toBeTruthy(); // a proper noun falls back
    expect(document.querySelectorAll('[data-missing-translation]').length).toBe(1);
    expect(screen.queryByText(/React Developer/)).toBeNull();
    expect(screen.getByRole('link', { name: 'عرض المشاريع' })).toBeTruthy();
  });

  it('shows no title line at all when no title exists in the language', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    load([settings[0], setting('3', { key: 'hero_titles', values: [t('English only')] })]);
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => {
      expect(document.querySelector('.animate-pulse')).toBeNull(); // settings have arrived
    });
    expect(screen.queryByText('>_')).toBeNull();
  });
});

describe('RotatingTitle', () => {
  it('changes title every few seconds and wraps around', async () => {
    stubBrowser({ reducedMotion: false });
    vi.useFakeTimers();
    render(<RotatingTitle titles={['One', 'Two']} />);
    const visible = () => document.querySelector('span[aria-hidden="true"].relative')?.textContent;
    expect(visible()).toBe('One');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(visible()).toContain('Two');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3500);
    });
    expect(visible()).toContain('One');
  });

  it('does not rotate with reduced motion: the first title stays', async () => {
    stubBrowser({ reducedMotion: true });
    vi.useFakeTimers();
    render(<RotatingTitle titles={['One', 'Two']} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10000);
    });
    expect(document.querySelector('span[aria-hidden="true"].relative')?.textContent).toBe('One');
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(<RotatingTitle titles={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
