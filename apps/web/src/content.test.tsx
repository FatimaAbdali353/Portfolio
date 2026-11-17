// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiBase, fetchContent } from './api/client';
import { createQueryClient } from './api/queries';
import { DataState } from './components/DataState';
import { LazyImage } from './components/LazyImage';
import { Modal } from './components/Modal';
import { Reveal } from './components/Reveal';
import { LocalizedText, resolveLocalized } from './i18n/localized';
import { ContentCheck } from './pages/ContentCheck';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const t = (en: string, ar = '') => ({ en, ar });
const project = {
  title: t('Site', 'موقع'),
  shortDescription: t('Short'),
  description: t('Long'),
  status: 'completed',
  categories: ['Web'],
  technologies: [{ name: 'React' }],
  features: [],
  role: t(''),
  challenges: t(''),
  githubUrl: 'https://github.com/x/y',
  liveDemoUrl: 'https://example.com',
  featured: false,
  screenshotIds: [],
};
const media = {
  id: 'm1',
  previewUrl: 'https://cdn/p.webp',
  thumbUrl: 'https://cdn/t.webp',
  width: 1600,
  height: 900,
};
const respond = (items: unknown[]) =>
  Promise.resolve(
    new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('fetchContent', () => {
  it('returns published items with their pictures', async () => {
    const fetcher = vi.fn(() =>
      respond([{ id: 'a', sortOrder: 0, data: project, media: [media] }]),
    );
    const items = await fetchContent('project', fetcher, 'https://api.test');
    expect(fetcher).toHaveBeenCalledWith('https://api.test/api/content/project');
    expect(items).toHaveLength(1);
    expect(items[0]?.data.title.en).toBe('Site');
    expect(items[0]?.media[0]?.previewUrl).toBe('https://cdn/p.webp');
  });

  it('skips a damaged item instead of breaking the whole page', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const bad = { ...project, githubUrl: 'nope' };
    const fetcher = vi.fn(() =>
      respond([
        { id: 'good', sortOrder: 0, data: project, media: [] },
        { id: 'bad', sortOrder: 1, data: bad, media: [] },
      ]),
    );
    const items = await fetchContent('project', fetcher, '');
    expect(items.map((i) => i.id)).toEqual(['good']);
    expect(console.warn).toHaveBeenCalled();
  });

  it('fails clearly when the server answers with an error or something unexpected', async () => {
    await expect(
      fetchContent(
        'project',
        vi.fn(() => Promise.resolve(new Response('x', { status: 500 }))),
        '',
      ),
    ).rejects.toBeInstanceOf(ApiError);
    await expect(
      fetchContent(
        'project',
        vi.fn(() => respond([{ nope: true }])),
        '',
      ),
    ).rejects.toThrow();
  });

  it('uses the same address as the website when no API address is configured', () => {
    vi.stubEnv('VITE_API_URL', '');
    expect(apiBase()).toBe('');
  });

  it('uses the configured API address, without a trailing slash', () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/');
    expect(apiBase()).toBe('https://api.example.com');
  });
});

describe('query client', () => {
  it('keeps data fresh for a minute and does not refetch just because the window was focused', () => {
    const defaults = createQueryClient().getDefaultOptions().queries;
    expect(defaults?.staleTime).toBe(60_000);
    expect(defaults?.refetchOnWindowFocus).toBe(false);
  });
});

describe('language fallback', () => {
  it('uses the chosen language and treats empty text as missing', () => {
    expect(resolveLocalized(t('Hello', 'مرحبا'), 'ar')).toEqual({ text: 'مرحبا', missing: false });
    expect(resolveLocalized(t('Hello', ''), 'ar')).toEqual({ text: '', missing: true });
    expect(resolveLocalized(t('Hello', '   '), 'ar').missing).toBe(true);
    expect(resolveLocalized(undefined, 'en').missing).toBe(true);
  });

  it('shows a clear note, never the other language, when a translation is missing (English)', () => {
    render(withProviders(<LocalizedText value={t('', 'نص عربي فقط')} />));
    expect(screen.getByText("This content isn't available in English yet.")).toBeTruthy();
    expect(screen.queryByText('نص عربي فقط')).toBeNull();
  });

  it('shows the note in Arabic when the Arabic text is missing', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    render(withProviders(<LocalizedText value={t('English only', '')} />));
    expect(screen.getByText('هذا المحتوى غير متوفر بالعربية بعد.')).toBeTruthy();
    expect(screen.queryByText('English only')).toBeNull();
  });

  it('proper nouns such as a name may fall back to the other language', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    render(withProviders(<LocalizedText value={t('Fatima Hasan', '')} fallbackToOther />));
    expect(screen.getByText('Fatima Hasan')).toBeTruthy();
  });
});

describe('DataState', () => {
  const state = (
    over: Partial<{ isPending: boolean; isError: boolean; refetch: () => unknown }> = {},
  ) => ({
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...over,
  });
  const show = (query: ReturnType<typeof state>, isEmpty = false) =>
    render(
      withProviders(
        <DataState query={query} isEmpty={isEmpty}>
          <p>the content</p>
        </DataState>,
      ),
    );

  it('shows a loading placeholder that screen readers announce', () => {
    show(state({ isPending: true }));
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText('the content')).toBeNull();
  });

  it('shows an error with a working Try again button', () => {
    const query = state({ isError: true });
    show(query);
    expect(screen.getByRole('alert').textContent).toContain('We could not load this right now.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(query.refetch).toHaveBeenCalledOnce();
  });

  it('shows a friendly message when there is nothing yet', () => {
    show(state(), true);
    expect(screen.getByText('Nothing here yet.')).toBeTruthy();
  });

  it('shows the content when it is ready', () => {
    show(state());
    expect(screen.getByText('the content')).toBeTruthy();
  });
});

describe('Modal', () => {
  function Harness({ onChange }: { onChange: (open: boolean) => void }) {
    return (
      <Modal open onOpenChange={onChange} title="Project details" description="More about it">
        <button type="button">inside</button>
      </Modal>
    );
  }

  it('is an accessible dialog with a title and a description', () => {
    render(withProviders(<Harness onChange={vi.fn()} />));
    const dialog = screen.getByRole('dialog', { name: 'Project details' });
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText('More about it')).toBeTruthy();
  });

  it('closes with the Close button and with the Escape key', () => {
    const onChange = vi.fn();
    render(withProviders(<Harness onChange={onChange} />));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onChange).toHaveBeenLastCalledWith(false);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('puts the Close button at the end edge so it flips in Arabic', () => {
    render(withProviders(<Harness onChange={vi.fn()} />));
    expect(screen.getByRole('button', { name: 'Close' }).className).toContain('end-3');
  });

  it('labels the Close button in Arabic', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    render(withProviders(<Harness onChange={vi.fn()} />));
    expect(screen.getByRole('button', { name: 'إغلاق' })).toBeTruthy();
  });
});

describe('LazyImage and Reveal', () => {
  it('loads pictures lazily, reserves their space and always has alt text', () => {
    render(<LazyImage src="https://cdn/x.webp" alt="A screenshot" width={1600} height={900} />);
    const img = screen.getByAltText('A screenshot');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('decoding')).toBe('async');
    expect((img.parentElement as HTMLElement).style.aspectRatio).toBe('1600 / 900');
    expect(img.className).toContain('opacity-0'); // fades in once loaded
    fireEvent.load(img);
    expect(img.className).toContain('opacity-100');
  });

  it('loads the first picture on screen right away', () => {
    render(<LazyImage src="https://cdn/x.webp" alt="" priority />);
    expect(document.querySelector('img')?.getAttribute('loading')).toBe('eager');
  });

  it('shows its content immediately with reduced motion', () => {
    render(
      withProviders(
        <Reveal>
          <p>hello</p>
        </Reveal>,
      ),
    );
    expect(screen.getByText('hello').parentElement?.getAttribute('style') ?? '').not.toContain(
      'opacity',
    );
  });
});

describe('Content check page', () => {
  const answer = (items: Record<string, unknown[]>) =>
    vi.fn((input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const type = url.split('/').pop() ?? '';
      return respond(items[type] ?? []);
    });

  it('lists projects with their pictures and opens a pop-up', async () => {
    vi.stubGlobal(
      'fetch',
      answer({ project: [{ id: 'p1', sortOrder: 0, data: project, media: [media] }] }),
    );
    render(withProviders(<ContentCheck />));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Site' })).toBeTruthy();
    });
    expect(screen.getByText('Short')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Site/ }));
    expect(await screen.findByRole('dialog', { name: 'Site' })).toBeTruthy();
  });

  it('says so, with Try again, when the API cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    render(withProviders(<ContentCheck />));
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0);
  });

  it('shows the missing-translation note for Arabic when only English exists', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    const englishOnly = {
      ...project,
      title: t('Only English', ''),
      shortDescription: t('Only English too', ''),
    };
    vi.stubGlobal(
      'fetch',
      answer({ project: [{ id: 'p1', sortOrder: 0, data: englishOnly, media: [] }] }),
    );
    render(withProviders(<ContentCheck />));
    await waitFor(() => {
      expect(document.querySelectorAll('[data-missing-translation]').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Only English')).toBeNull();
  });
});
