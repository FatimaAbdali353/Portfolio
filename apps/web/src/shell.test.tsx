// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './layout/AppShell';
import { en } from './i18n/en';
import { APP_ROUTES } from './routes';
import { renderAt, stubBrowser } from './test-utils';

let scrollTo = vi.fn();
beforeEach(() => {
  localStorage.clear();
  scrollTo = stubBrowser().scrollTo;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const shell = () => <AppShell />;

describe('routes', () => {
  it.each(APP_ROUTES)(
    '$path shows its own page with its own browser title',
    async ({ key, path }) => {
      renderAt(path, shell());
      // Pages load on demand, so wait for the page. The Home page's heading is the owner's name, not the word "Home".
      expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(
        key === 'home' ? 'Fatima Hasan' : en.nav[key],
      );
      expect(document.title).toBe(
        key === 'home' ? 'Fatima Hasan | Portfolio' : `${en.nav[key]} · Fatima Hasan | Portfolio`,
      );
    },
  );

  it('has exactly the eight public pages', () => {
    expect(APP_ROUTES.map((r) => r.path)).toEqual([
      '/',
      '/about',
      '/education',
      '/experience',
      '/certificates',
      '/skills',
      '/projects',
      '/contact',
    ]);
  });

  it('shows the friendly 404 page for unknown addresses, with a way home, and asks search engines not to index it', () => {
    renderAt('/no/such/page', shell());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page not found');
    expect(screen.getByRole('link', { name: 'Back to Home' }).getAttribute('href')).toBe('/');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
  });

  it('shows the 404 page in Arabic and right-to-left when Arabic is chosen', () => {
    renderAt('/missing', shell(), 'ar');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('الصفحة غير موجودة');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('link', { name: 'العودة إلى الرئيسية' })).toBeTruthy();
  });

  it('loads any page directly (a refresh on /projects stays on /projects)', async () => {
    renderAt('/projects', shell());
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Projects');
  });
});

describe('navigation', () => {
  it('offers the desktop sidebar and the mobile bar, each with all eight pages', () => {
    renderAt('/about', shell());
    const navs = screen.getAllByRole('navigation', { name: 'Main navigation' });
    expect(navs).toHaveLength(2);
    for (const nav of navs) {
      const names = within(nav)
        .getAllByRole('link')
        .map((l) => l.getAttribute('aria-label'));
      expect(names).toEqual([
        'Home',
        'About',
        'Education',
        'Experience',
        'Certificates',
        'Skills',
        'Projects',
        'Contact',
      ]);
      expect(within(nav).getByRole('link', { name: 'About' }).getAttribute('aria-current')).toBe(
        'page',
      );
      expect(
        within(nav).getByRole('link', { name: 'Home' }).getAttribute('aria-current'),
      ).toBeNull();
    }
  });

  it('keeps theme, palette and language controls reachable from both navigation layouts', () => {
    renderAt('/', shell());
    expect(screen.getAllByRole('group', { name: 'Display settings' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'العربية' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /Color palette/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Switch to dark mode' }).length).toBeGreaterThan(
      0,
    );
  });

  it('moves to another page, updates the title and puts focus on the new page', async () => {
    renderAt('/', shell());
    const [sidebar] = screen.getAllByRole('navigation', { name: 'Main navigation' });
    fireEvent.click(within(sidebar as HTMLElement).getByRole('link', { name: 'Contact' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Contact');
    });
    expect(document.title).toBe('Contact · Fatima Hasan | Portfolio');
    expect(document.activeElement?.id).toBe('main');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('starts with a skip link that targets the main area', () => {
    renderAt('/', shell());
    const first = document.querySelector('a');
    expect(first?.textContent).toBe('Skip to main content');
    expect(first?.getAttribute('href')).toBe('#main');
    expect(document.getElementById('main')?.tagName).toBe('MAIN');
  });
});

describe('Back to Top', () => {
  it('stays hidden at the top, appears after scrolling, and scrolls to the top when used', () => {
    renderAt('/', shell());
    const button = screen.getByTitle('Back to top');
    expect(button.getAttribute('aria-hidden')).toBe('true');
    expect(button.getAttribute('tabindex')).toBe('-1');
    Object.defineProperty(window, 'scrollY', { value: 900, configurable: true });
    fireEvent.scroll(window);
    expect(button.getAttribute('aria-hidden')).toBe('false');
    fireEvent.click(button);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' }); // "auto" because reduced motion is on
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('sits above the mobile bar on phones and in the corner on desktop (no overlap)', () => {
    renderAt('/', shell());
    const cls = screen.getByTitle('Back to top').className;
    expect(cls).toContain('bottom-24'); // clear of the bottom navigation
    expect(cls).toContain('lg:bottom-8');
  });
});
