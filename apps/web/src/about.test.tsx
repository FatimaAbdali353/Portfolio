// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutPage } from './pages/AboutPage';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const t = (en: string, ar = '') => ({ en, ar });
const entry = (id: string, data: Record<string, unknown>, sortOrder = 0) => ({
  id,
  sortOrder,
  media: [],
  data,
});
const story = entry('s', {
  key: 'about_story',
  value: t('First paragraph.\n\nSecond paragraph.', 'الفقرة الأولى.'),
});
const card = (id: string, kind: string, title: string, body = 'Body') =>
  entry(id, { kind, title: t(title, title + ' ع'), body: t(body, body + ' ع') });

const load = (settings: unknown[], cards: unknown[]) => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify({ items: url.includes('about_card') ? cards : settings }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    ),
  );
  render(withProviders(<AboutPage />));
};

describe('AboutPage', () => {
  it('splits the story into paragraphs and offers the CV download', async () => {
    load([story], []);
    expect(await screen.findByText('First paragraph.')).toBeTruthy();
    expect(screen.getByText('Second paragraph.')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Download CV' });
    expect(link.getAttribute('href')).toBe('/Fatima_Hasan_CV.pdf');
    expect(link.getAttribute('download')).toBe('Fatima_Hasan_CV.pdf');
    expect(document.title).toBe('About · Fatima Hasan | Portfolio');
  });

  it('shows the info cards in a fixed order, whatever order they were created in', async () => {
    load(
      [story],
      [
        card('c1', 'fun_facts', 'Fun facts'),
        card('c2', 'technologies', 'Technologies I use'),
        card('c3', 'goals', 'My goals'),
      ],
    );
    await screen.findByText('Technologies I use');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Technologies I use',
      'My goals',
      'Fun facts',
    ]);
  });

  it('shows no empty cards area and no "nothing here" message when no card is published', async () => {
    load([story], []);
    await screen.findByText('First paragraph.');
    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull();
    });
    expect(screen.queryByText('Nothing here yet.')).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('shows one clear note when the story has no Arabic yet, and Arabic labels', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    load([entry('s', { key: 'about_story', value: t('English only') })], []);
    expect(await screen.findByRole('link', { name: 'تحميل السيرة الذاتية' })).toBeTruthy();
    await waitFor(() => {
      expect(document.querySelectorAll('[data-missing-translation]').length).toBe(1);
    });
    expect(screen.queryByText('English only')).toBeNull();
  });

  it('shows the retry state if the cards cannot be loaded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.includes('about_card')
          ? Promise.reject(new Error('offline'))
          : Promise.resolve(
              new Response(JSON.stringify({ items: [story] }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }),
            ),
      ),
    );
    render(withProviders(<AboutPage />));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
