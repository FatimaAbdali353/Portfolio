// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicItem } from './api/client';
import { ProjectCard } from './components/ProjectCard';
import { filterByCategory, projectCategories, sortProjects } from './components/projectList';
import { categoriesLabel, categoryLabel, projectIcon, projectYear } from './components/projectMeta';
import { ProjectsPage } from './pages/ProjectsPage';
import { TECH_ICON_KEYS } from '@portfolio/types';
import { techIcon } from './components/techIcons';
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
function item(over: Partial<PublicItem<'project'>['data']> = {}): PublicItem<'project'> {
  return {
    id: 'p1',
    sortOrder: 0,
    media: [
      {
        id: 'm',
        previewUrl: 'https://cdn/p.webp',
        thumbUrl: 'https://cdn/t.webp',
        width: 1600,
        height: 900,
      },
    ],
    data: {
      title: t('Portfolio', 'معرض'),
      shortDescription: t('A full-stack portfolio.', 'معرض متكامل.'),
      description: t('Long'),
      status: 'completed',
      categories: ['Web'],
      technologies: [
        { name: 'React', icon: 'react' },
        { name: 'C#', icon: 'csharp' },
        { name: 'Mystery tool', icon: 'nope' },
      ],
      features: [],
      role: t(''),
      challenges: t(''),
      githubUrl: 'https://github.com/x/y',
      liveDemoUrl: 'https://example.com',
      featured: false,
      screenshotIds: [],
      ...over,
    },
  };
}
const show = (data: PublicItem<'project'>, onOpen = vi.fn()) => {
  render(withProviders(<ProjectCard item={data} onOpen={onOpen} />));
  return onOpen;
};

describe('ProjectCard', () => {
  it('shows the title, a short description, the status and a View details button', () => {
    show(item());
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Portfolio');
    expect(screen.getByText('A full-stack portfolio.')).toBeTruthy();
    const status = screen.getByText('Completed'); // the status is written out, never only a color
    expect(status.className).toBe('status-pill');
    expect(status.getAttribute('data-status')).toBe('completed');
    expect(screen.getByRole('button', { name: 'View details: Portfolio' })).toBeTruthy();
  });

  it('opens the details when the button is used', () => {
    const onOpen = show(item());
    fireEvent.click(screen.getByRole('button', { name: /View details/ }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('lists every technology as a chip with its logo, and the logos are hidden from screen readers', () => {
    show(item());
    const list = screen.getByRole('list', { name: 'Technologies' });
    const chips = within(list).getAllByRole('listitem');
    expect(chips.map((c) => c.textContent)).toEqual(['React', 'C#', 'Mystery tool']);
    for (const chip of chips) {
      const icon = chip.querySelector('svg');
      expect(icon, chip.textContent).not.toBeNull();
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('keeps technology names left-to-right so C# and .NET stay readable in Arabic', () => {
    show(item());
    for (const chip of within(screen.getByRole('list', { name: 'Technologies' })).getAllByRole(
      'listitem',
    )) {
      expect(chip.getAttribute('dir')).toBe('ltr');
    }
  });

  it('shows the project kind and year under the title when given, otherwise the categories', () => {
    const { unmount } = render(
      withProviders(
        <ProjectCard
          item={item({ kind: t('Personal project'), date: '2026-03' })}
          onOpen={vi.fn()}
        />,
      ),
    );
    expect(screen.getByText('Personal project · 2026')).toBeTruthy();
    unmount();
    cleanup();
    show(item({ categories: ['Mobile', 'Web'] }));
    expect(screen.getByText('Mobile, Web')).toBeTruthy();
  });

  it('does not repeat the screenshot: the card is text and chips, the pictures live in the details', () => {
    show(item());
    expect(document.querySelector('img')).toBeNull();
  });

  it('speaks Arabic: status, button and a clear note for untranslated text', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    show(item({ title: t('English only', ''), shortDescription: t('Also English only', '') }));
    expect(screen.getByText('مكتمل')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'عرض التفاصيل' })).toBeTruthy();
    expect(screen.queryByText('English only')).toBeNull();
    expect(document.querySelectorAll('[data-missing-translation]').length).toBe(2);
  });

  it('handles a project with no technologies and no meta', () => {
    show(item({ technologies: [], categories: [] }));
    expect(screen.queryByRole('list', { name: 'Technologies' })).toBeNull();
    expect(screen.getByRole('button', { name: /View details/ })).toBeTruthy();
  });
});

describe('project helpers', () => {
  it('picks the badge icon from the first category', () => {
    expect(projectIcon(['Mobile'])).not.toBe(projectIcon(['Web']));
    expect(projectIcon(['Desktop'])).not.toBe(projectIcon(['ERP']));
    expect(projectIcon([])).toBe(projectIcon(['Something else']));
    expect(projectIcon(['iOS'])).toBe(projectIcon(['Mobile']));
  });
  it('takes the year from the month', () => {
    expect(projectYear('2026-03')).toBe('2026');
    expect(projectYear(undefined)).toBeUndefined();
    expect(projectYear('soon')).toBeUndefined();
  });
  it('finds a logo for known technologies and a neutral icon for the rest', () => {
    expect(techIcon('react')).not.toBe(techIcon('python'));
    expect(techIcon('nope')).toBe(techIcon(undefined));
    expect(techIcon('aspnet')).toBe(techIcon('dotnet'));
  });
});

describe('status colors and the details pop-up frame', () => {
  it('colors each status differently through its own data attribute', () => {
    for (const status of ['completed', 'in_progress', 'planned'] as const) {
      show(item({ status }));
      expect(document.querySelector(`.status-pill[data-status="${status}"]`)).not.toBeNull();
      cleanup();
    }
  });

  it('scrolls an inner box, so the gradient edge of the pop-up frame cannot scroll into the content', async () => {
    const { Modal } = await import('./components/Modal');
    render(
      withProviders(
        <Modal open onOpenChange={vi.fn()} title="Frame">
          <p>Long content</p>
        </Modal>,
      ),
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('fx-card');
    expect(dialog.className).not.toContain('overflow-y-auto'); // the frame itself never scrolls
    expect(dialog.querySelector('[data-modal-scroll]')?.className).toContain('overflow-y-auto');
  });
});

describe('project list helpers', () => {
  const p = (id: string, order: number, over: Partial<PublicItem<'project'>['data']> = {}) => ({
    ...item(over),
    id,
    sortOrder: order,
  });
  const ids = (list: { id: string }[]) => list.map((x) => x.id);

  it('collects each category once, ignoring capitals, sorted A to Z', () => {
    const list = [p('a', 0, { categories: ['Web', 'ERP'] }), p('b', 1, { categories: ['web'] })];
    expect(projectCategories(list)).toEqual(['ERP', 'Web']);
  });

  it('filters by category ignoring capitals, and null keeps everything', () => {
    const list = [p('a', 0, { categories: ['Web'] }), p('b', 1, { categories: ['Mobile'] })];
    expect(ids(filterByCategory(list, 'web'))).toEqual(['a']);
    expect(ids(filterByCategory(list, null))).toEqual(['a', 'b']);
  });

  it('puts featured first then keeps the owner order', () => {
    const list = [
      p('a', 0),
      p('b', 1, { featured: true }),
      p('c', 2),
      p('d', 3, { featured: true }),
    ];
    expect(ids(sortProjects(list, 'featured'))).toEqual(['b', 'd', 'a', 'c']);
  });

  it('sorts newest and oldest by date, with undated projects always last', () => {
    const list = [
      p('none', 0),
      p('old', 1, { date: '2023-05' }),
      p('new', 2, { date: '2026-01' }),
      p('mid', 3, { date: '2024-09' }),
    ];
    expect(ids(sortProjects(list, 'newest'))).toEqual(['new', 'mid', 'old', 'none']);
    expect(ids(sortProjects(list, 'oldest'))).toEqual(['old', 'mid', 'new', 'none']);
  });

  it('does not change the list it is given', () => {
    const list = [p('a', 1), p('b', 0)];
    sortProjects(list, 'featured');
    expect(ids(list)).toEqual(['a', 'b']);
  });
});

describe('ProjectsPage filters, sorting and Load more', () => {
  const make = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const base = item({
        title: t(`Project ${String(i + 1)}`),
        categories: [i % 2 === 0 ? 'Web' : 'Mobile'],
        date: `20${String(20 + i)}-01`,
      });
      return { id: `p${String(i + 1)}`, sortOrder: i, data: base.data, media: [] };
    });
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
    render(withProviders(<ProjectsPage />));
  };
  const titles = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

  it('shows six at first, then six more each time Load more is used, until none are left', async () => {
    load(make(8));
    await screen.findByText('Project 1');
    expect(titles()).toHaveLength(6);
    expect(screen.getByRole('status').textContent).toBe('Showing 6 of 8 projects');
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(titles()).toHaveLength(8);
    expect(screen.getByRole('status').textContent).toBe('Showing 8 of 8 projects');
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('moves keyboard focus to the first newly loaded card', async () => {
    load(make(8));
    await screen.findByText('Project 1');
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('View details: Project 7');
  });

  it('filters by category, marks the chosen chip, and starts again from the first page', async () => {
    load(make(8));
    await screen.findByText('Project 1');
    const chip = screen.getByRole('button', { name: 'Mobile' });
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(titles()).toEqual(['Project 2', 'Project 4', 'Project 6', 'Project 8']);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(titles()).toHaveLength(6);
  });

  it('sorts newest first and oldest first from the menu', async () => {
    load(make(3));
    await screen.findByText('Project 1');
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'newest' },
    });
    expect(titles()).toEqual(['Project 3', 'Project 2', 'Project 1']);
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort by' }), {
      target: { value: 'oldest' },
    });
    expect(titles()).toEqual(['Project 1', 'Project 2', 'Project 3']);
  });

  it('speaks Arabic for the controls', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    load(make(8));
    expect(await screen.findByRole('button', { name: 'عرض المزيد' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'ترتيب حسب' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'الكل' })).toBeTruthy();
  });
});

describe('category names in Arabic', () => {
  const names = { web: 'ويب', erp: 'ERP' };
  it('translates known categories (ignoring capitals) and leaves others as written', () => {
    expect(categoryLabel('Web', names)).toBe('ويب');
    expect(categoryLabel('Quantum', names)).toBe('Quantum');
    expect(categoriesLabel(['Web', 'ERP'], names, '، ')).toBe('ويب، ERP');
  });

  it('shows translated category buttons and card meta in Arabic', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              items: [
                {
                  id: 'p1',
                  sortOrder: 0,
                  media: [],
                  data: item({ categories: ['Web', 'Mobile'] }).data,
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
      ),
    );
    render(withProviders(<ProjectsPage />));
    expect(await screen.findByRole('button', { name: 'ويب' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'جوّال' })).toBeTruthy();
    expect(screen.getByText('ويب، جوّال')).toBeTruthy();
  });
});

describe('logo keys offered by the admin', () => {
  it('every key the dashboard can pick has a real logo on the website', () => {
    for (const key of TECH_ICON_KEYS) expect(techIcon(key), key).not.toBe(techIcon(undefined));
  });
});
