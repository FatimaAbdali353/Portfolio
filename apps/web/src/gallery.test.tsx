// @vitest-environment jsdom
import type { PublicMedia } from '@portfolio/types';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicItem } from './api/client';
import { ProjectDetails } from './components/ProjectDetails';
import { ProjectGallery } from './components/ProjectGallery';
import { ProjectsPage } from './pages/ProjectsPage';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const shot = (n: number): PublicMedia => ({
  id: `m${n}`,
  previewUrl: `https://cdn/p${n}.webp`,
  thumbUrl: `https://cdn/t${n}.webp`,
  width: 1600,
  height: 1000,
});
const shots = (count: number) => Array.from({ length: count }, (_, i) => shot(i + 1));
const gallery = (count: number) =>
  render(withProviders(<ProjectGallery media={shots(count)} title="Shop" />));
const counter = () => screen.getByText(/ of \d+| من \d+/).textContent;
const mainImage = () =>
  document.querySelector<HTMLImageElement>('[aria-roledescription="carousel"] > div img');

describe('ProjectGallery', () => {
  it('shows the first screenshot, a counter and a thumbnail for every picture', () => {
    gallery(5);
    expect(counter()).toBe('1 of 5');
    expect(mainImage()?.getAttribute('src')).toBe('https://cdn/p1.webp');
    expect(mainImage()?.alt).toBe('Screenshot 1 of 5: Shop');
    expect(
      within(screen.getByRole('group', { name: 'Screenshots' })).getAllByRole('listitem'),
    ).toHaveLength(5);
  });

  it('moves with the next and previous buttons, wrapping around at both ends', () => {
    gallery(3);
    fireEvent.click(screen.getByRole('button', { name: 'Next screenshot' }));
    expect(counter()).toBe('2 of 3');
    fireEvent.click(screen.getByRole('button', { name: 'Next screenshot' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next screenshot' }));
    expect(counter()).toBe('1 of 3'); // after the last comes the first
    fireEvent.click(screen.getByRole('button', { name: 'Previous screenshot' }));
    expect(counter()).toBe('3 of 3'); // before the first comes the last
  });

  it('jumps to a thumbnail and marks it as the current one', () => {
    gallery(6);
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot 4 of 6: Shop' }));
    expect(counter()).toBe('4 of 6');
    expect(
      screen.getByRole('button', { name: 'Screenshot 4 of 6: Shop' }).getAttribute('aria-current'),
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Screenshot 1 of 6: Shop' }).getAttribute('aria-current'),
    ).toBeNull();
    expect(mainImage()?.getAttribute('src')).toBe('https://cdn/p4.webp');
  });

  it('works with the keyboard: arrows, Home and End', () => {
    gallery(4);
    const group = screen.getByRole('group', { name: 'Screenshots' });
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(counter()).toBe('2 of 4');
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(counter()).toBe('1 of 4');
    fireEvent.keyDown(group, { key: 'End' });
    expect(counter()).toBe('4 of 4');
    fireEvent.keyDown(group, { key: 'Home' });
    expect(counter()).toBe('1 of 4');
    fireEvent.keyDown(group, { key: 'x' });
    expect(counter()).toBe('1 of 4');
  });

  it('can be focused, so keyboard users can reach the arrow-key control', () => {
    gallery(3);
    expect(screen.getByRole('group', { name: 'Screenshots' }).getAttribute('tabindex')).toBe('0');
  });

  it('swipes on a touch screen (drag left shows the next picture in English)', () => {
    gallery(3);
    const group = screen.getByRole('group', { name: 'Screenshots' });
    fireEvent.pointerDown(group, { clientX: 300 });
    fireEvent.pointerUp(group, { clientX: 200 });
    expect(counter()).toBe('2 of 3');
    fireEvent.pointerDown(group, { clientX: 100 });
    fireEvent.pointerUp(group, { clientX: 130 }); // too short: ignored
    expect(counter()).toBe('2 of 3');
    fireEvent.pointerDown(group, { clientX: 100 });
    fireEvent.pointerUp(group, { clientX: 220 }); // drag right: back
    expect(counter()).toBe('1 of 3');
  });

  it('hides all controls when there is only one screenshot, and shows nothing when there are none', () => {
    const one = gallery(1);
    expect(screen.queryByRole('button', { name: 'Next screenshot' })).toBeNull();
    expect(screen.queryByText(/ of /)).toBeNull();
    expect(mainImage()).not.toBeNull();
    one.unmount();
    const none = gallery(0);
    expect(none.container.innerHTML).toBe('');
  });

  it('follows the reading direction in Arabic: Left goes forward, and the labels are Arabic', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    gallery(3);
    expect(counter()).toBe('1 من 3');
    const group = screen.getByRole('group', { name: 'لقطات الشاشة' });
    fireEvent.keyDown(group, { key: 'ArrowLeft' });
    expect(counter()).toBe('2 من 3');
    fireEvent.keyDown(group, { key: 'ArrowRight' });
    expect(counter()).toBe('1 من 3');
    fireEvent.pointerDown(group, { clientX: 100 });
    fireEvent.pointerUp(group, { clientX: 220 }); // drag right is forward in Arabic
    expect(counter()).toBe('2 من 3');
    expect(screen.getByRole('button', { name: 'لقطة الشاشة السابقة' })).toBeTruthy();
  });

  it('places the buttons on logical sides so they flip in Arabic', () => {
    gallery(3);
    expect(screen.getByRole('button', { name: 'Previous screenshot' }).className).toContain(
      'start-3',
    );
    expect(screen.getByRole('button', { name: 'Next screenshot' }).className).toContain('end-3');
  });
});

const t = (en: string, ar = '') => ({ en, ar });
const item = (
  over: Partial<PublicItem<'project'>['data']> = {},
  count = 3,
): PublicItem<'project'> => ({
  id: 'p1',
  sortOrder: 0,
  media: shots(count),
  data: {
    title: t('Shop', 'متجر'),
    shortDescription: t('Short'),
    description: t('A shop.\nWith two lines.', 'متجر.'),
    status: 'in_progress',
    categories: ['Web'],
    technologies: [{ name: 'React', icon: 'react' }],
    features: [t('Fast checkout', 'دفع سريع'), t('Dark mode')],
    role: t('Built the front end', ''),
    challenges: t(''),
    githubUrl: 'https://github.com/x/shop',
    liveDemoUrl: 'https://shop.example.com',
    featured: false,
    screenshotIds: [],
    ...over,
  },
});
const details = (data: PublicItem<'project'> | undefined) =>
  render(withProviders(<ProjectDetails item={data} open onOpenChange={vi.fn()} />));

describe('ProjectDetails', () => {
  it('is a dialog with the title, status, gallery, description, features and technologies', () => {
    details(item());
    const dialog = screen.getByRole('dialog', { name: 'Shop' });
    expect(within(dialog).getByText('In progress')).toBeTruthy();
    expect(within(dialog).getByRole('group', { name: 'Screenshots' })).toBeTruthy();
    expect(within(dialog).getByText(/A shop\./)).toBeTruthy();
    expect(within(dialog).getByRole('heading', { name: 'Features' })).toBeTruthy();
    expect(within(dialog).getByText('Fast checkout')).toBeTruthy();
    expect(within(dialog).getByRole('list', { name: 'Technologies' })).toBeTruthy();
  });

  it('offers only the GitHub link (no Live Demo), opening in a new tab safely', () => {
    details(item());
    const github = screen.getByRole('link', { name: /GitHub/ });
    expect(github.getAttribute('href')).toBe('https://github.com/x/shop');
    expect(github.getAttribute('target')).toBe('_blank');
    expect(github.getAttribute('rel')).toBe('noopener noreferrer');
    expect(github.textContent).toContain('opens in a new tab'); // announced to screen readers
    expect(screen.queryByRole('link', { name: /Live Demo/ })).toBeNull();
    expect(document.body.textContent).not.toContain('shop.example.com');
  });

  it('shows my role only when written, and hides empty sections (no empty headings)', () => {
    details(item());
    expect(screen.getByRole('heading', { name: 'My role' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Challenges and solutions' })).toBeNull();
  });

  it('works for a project with no screenshots and no features', () => {
    details(item({ features: [] }, 0));
    expect(screen.queryByRole('group', { name: 'Screenshots' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Features' })).toBeNull();
    expect(screen.getByRole('link', { name: /GitHub/ })).toBeTruthy();
  });

  it('shows the missing-translation note instead of English text in Arabic, but keeps the GitHub link', () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    details(item({ description: t('English only', '') }));
    expect(screen.queryByText('English only')).toBeNull();
    expect(screen.getAllByText('هذا المحتوى غير متوفر بالعربية بعد.').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /GitHub/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /العرض المباشر/ })).toBeNull();
  });

  it('renders nothing without a project', () => {
    details(undefined);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('ProjectsPage', () => {
  const respond = (items: unknown[]) =>
    Promise.resolve(
      new Response(JSON.stringify({ items }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

  it('lists the projects as cards and opens the details with all their screenshots', async () => {
    const data = item().data;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([{ id: 'p1', sortOrder: 0, data, media: shots(4) }])),
    );
    render(withProviders(<ProjectsPage />));
    expect(await screen.findByRole('button', { name: 'View details: Shop' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'View details: Shop' }));
    const dialog = await screen.findByRole('dialog', { name: 'Shop' });
    await waitFor(() => {
      expect(within(dialog).getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
    });
    expect(within(dialog).getByText('1 of 4')).toBeTruthy();
  });

  it('shows the empty message when nothing is published, and an error with Try again when the API is down', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => respond([])),
    );
    const first = render(withProviders(<ProjectsPage />));
    expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
    first.unmount();
    cleanup();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    render(withProviders(<ProjectsPage />));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
