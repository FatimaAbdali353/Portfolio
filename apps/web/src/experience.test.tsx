// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { experienceIcon, newestFirst } from './components/experienceMeta';
import { formatDuration, formatMonthYear, monthsBetween } from './i18n/dates';
import { ExperiencePage } from './pages/ExperiencePage';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dates and durations', () => {
  it('formats a month and year in English and Arabic (Latin digits)', () => {
    expect(formatMonthYear('2026-02-01', 'en')).toBe('Feb 2026');
    const arabic = formatMonthYear('2026-02-01', 'ar');
    expect(arabic).toContain('2026');
    expect(arabic).not.toBe('Feb 2026');
    expect(formatMonthYear('bad', 'en')).toBe('bad');
  });
  it('counts months including the first and the last', () => {
    expect(monthsBetween('2026-02-01', '2026-05-31')).toBe(4);
    expect(monthsBetween('2025-08-01', '2025-12-31')).toBe(5);
    expect(monthsBetween('2024-09-01', '2026-05-31')).toBe(21);
    expect(monthsBetween('2026-03-10', '2026-03-20')).toBe(1);
    expect(monthsBetween('2026-01-01', undefined, new Date(Date.UTC(2026, 3, 15)))).toBe(4); // still going: counts up to now
  });
  it('writes a duration in words', () => {
    expect(formatDuration(4, 'en')).toBe('4 months');
    expect(formatDuration(1, 'en')).toBe('1 month');
    expect(formatDuration(12, 'en')).toBe('1 year');
    expect(formatDuration(21, 'en')).toBe('1 year and 9 months');
    expect(formatDuration(21, 'ar')).toMatch(/21|9/);
    expect(formatDuration(21, 'ar')).not.toMatch(/year|month/);
  });
});

describe('experience helpers', () => {
  it('sorts newest first, and puts a role that is still going first', () => {
    const list = [
      { startDate: '2024-09-01', endDate: '2026-05-31' },
      { startDate: '2026-02-01', endDate: '2026-05-31' },
      { startDate: '2025-08-01', endDate: '2025-12-31' },
      { startDate: '2026-02-01' },
    ];
    expect([...list].sort(newestFirst).map((e) => `${e.startDate}|${e.endDate ?? 'now'}`)).toEqual([
      '2026-02-01|now',
      '2026-02-01|2026-05-31',
      '2025-08-01|2025-12-31',
      '2024-09-01|2026-05-31',
    ]);
  });
  it('picks an icon by type, with a briefcase when none was chosen', () => {
    expect(experienceIcon('academic')).not.toBe(experienceIcon('internship'));
    expect(experienceIcon(undefined)).toBe(experienceIcon('employment'));
  });
});

const t = (en: string, ar = '') => ({ en, ar });
const entry = (id: string, over: Record<string, unknown>) => ({
  id,
  sortOrder: 0,
  media: [],
  data: {
    organization: t('Acme'),
    role: t('Intern'),
    startDate: '2026-02-01',
    endDate: '2026-05-31',
    responsibilities: t('Did A\nDid B'),
    achievements: t(''),
    description: t(''),
    ...over,
  },
});
const respond = (items: unknown[]) =>
  Promise.resolve(
    new Response(JSON.stringify({ items }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

describe('ExperiencePage', () => {
  it('shows a timeline newest first, with type, dates and duration as chips', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        respond([
          entry('old', {
            role: t('Older role'),
            startDate: '2024-09-01',
            endDate: '2026-05-31',
            type: 'academic',
          }),
          entry('new', { role: t('Newest role'), type: 'internship' }),
        ]),
      ),
    );
    render(withProviders(<ExperiencePage />));
    expect(await screen.findByRole('heading', { level: 2, name: 'Newest role' })).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Newest role',
      'Older role',
    ]);
    const [first] = screen.getAllByRole('article');
    const [chipList] = within(first as HTMLElement).getAllByRole('list'); // the first list in a card is the chips
    const chips = within(chipList as HTMLElement)
      .getAllByRole('listitem')
      .map((c) => c.textContent);
    expect(chips).toEqual(['Internship', 'Feb 2026 – May 2026', '4 months']);
    expect(document.querySelector('ol')).not.toBeNull(); // the timeline itself is an ordered list
  });

  it('turns each line of the responsibilities into a bullet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([entry('a', {})])),
    );
    render(withProviders(<ExperiencePage />));
    expect(await screen.findByRole('heading', { name: 'Responsibilities' })).toBeTruthy();
    expect(screen.getByText('Did A')).toBeTruthy();
    expect(screen.getByText('Did B')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Achievements' })).toBeNull(); // nothing written: no empty heading
  });

  it('shows "Present" for a role that has no end date', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([entry('a', { endDate: undefined })])),
    );
    render(withProviders(<ExperiencePage />));
    expect(await screen.findByText(/Feb 2026 – Present/)).toBeTruthy();
  });

  it('shows the clear note once, not on every line, when the Arabic text is missing', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([entry('a', { type: 'internship' })])),
    );
    render(withProviders(<ExperiencePage />));
    expect(await screen.findByRole('heading', { name: 'المسؤوليات' })).toBeTruthy();
    expect(screen.queryByText('Did A')).toBeNull();
    const notes = document.querySelectorAll('[data-missing-translation]');
    expect(notes.length).toBe(3); // role, organization, responsibilities: one each
    expect(screen.getByText('تدريب')).toBeTruthy();
  });

  it('shows the empty message and the error state', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([])),
    );
    const first = render(withProviders(<ExperiencePage />));
    expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
    first.unmount();
    cleanup();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    render(withProviders(<ExperiencePage />));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('puts the timeline line and nodes on the start side so they flip in Arabic', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([entry('a', {})])),
    );
    render(withProviders(<ExperiencePage />));
    await screen.findByRole('heading', { level: 2 });
    expect(document.querySelector('ol > span')?.className).toContain('start-');
    expect(document.querySelector('ol > li')?.className).toContain('ps-');
  });
});
