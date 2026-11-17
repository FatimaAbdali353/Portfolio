// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageSwitcher, PaletteSwitcher, ThemeToggle } from './controls';
import { PreferencesProvider, usePreferences } from './PreferencesProvider';
import { STORAGE_KEY } from './preferences';

const labels = {
  theme: { switchToLight: 'Switch to light', switchToDark: 'Switch to dark' },
  palette: { group: 'Palette', options: { 'purple-pink': 'Purple', 'amber-orange': 'Amber' } },
  language: { group: 'Language' },
};

function Controls() {
  const { theme, palette, locale, dir } = usePreferences();
  return (
    <>
      <p data-testid="state">{[theme, palette, locale, dir].join(',')}</p>
      <ThemeToggle labels={labels.theme} />
      <PaletteSwitcher labels={labels.palette} />
      <LanguageSwitcher labels={labels.language} />
    </>
  );
}

const state = () => screen.getByTestId('state').textContent;
const root = () => document.documentElement;

beforeEach(() => {
  localStorage.clear();
});
afterEach(cleanup);

describe('PreferencesProvider', () => {
  it('starts from defaults and applies them to the page', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    expect(state()).toBe('light,purple-pink,en,ltr'); // jsdom has no dark-mode preference
    expect([root().dataset.theme, root().dataset.palette, root().lang, root().dir]).toEqual([
      'light',
      'purple-pink',
      'en',
      'ltr',
    ]);
  });

  it('theme button describes the action and flips the theme', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark' }));
    expect(state()).toMatch(/^dark,/);
    expect(root().dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light' })).toBeTruthy();
  });

  it('changes palette and marks the selection without relying on color', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    const amber = screen.getByRole('button', { name: 'Amber' });
    expect(amber.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(amber);
    expect(amber.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Purple' }).getAttribute('aria-pressed')).toBe(
      'false',
    );
    expect(root().dataset.palette).toBe('amber-orange');
  });

  it('switches to Arabic: language and right-to-left direction', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    expect(screen.getByRole('button', { name: 'English' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(state()).toMatch(/,ar,rtl$/);
    expect([root().lang, root().dir]).toEqual(['ar', 'rtl']);
  });

  it('remembers choices across reloads', () => {
    const first = render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Amber' }));
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toMatchObject({
      palette: 'amber-orange',
      locale: 'ar',
    });
    first.unmount();
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    expect(state()).toBe('light,amber-orange,ar,rtl');
  });

  it('keeps the admin in English even if Arabic was saved', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ locale: 'ar', palette: 'amber-orange' }));
    render(
      <PreferencesProvider lockLocale="en">
        <Controls />
      </PreferencesProvider>,
    );
    expect(state()).toBe('light,amber-orange,en,ltr');
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(state()).toMatch(/,en,ltr$/);
  });

  it('follows changes made in another tab', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ theme: 'dark', palette: 'amber-orange', locale: 'ar' }),
    );
    fireEvent(window, new StorageEvent('storage', { key: STORAGE_KEY }));
    expect(state()).toBe('dark,amber-orange,ar,rtl');
  });

  it('refuses to be used outside the provider', () => {
    expect(() => render(<Controls />)).toThrow(/PreferencesProvider/);
  });

  it('does not save anything until the visitor changes a setting', () => {
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('never overwrites a newer saved choice when the system theme changes', () => {
    const listeners: (() => void)[] = [];
    let dark = false;
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return query.includes('dark') ? dark : false; // read live, like a real browser
      },
      media: query,
      addEventListener: (_: string, fn: () => void) => listeners.push(fn),
      removeEventListener: () => undefined,
    }));
    render(
      <PreferencesProvider>
        <Controls />
      </PreferencesProvider>,
    );
    // Another window saved a choice; this one has not been told yet.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ theme: 'dark', palette: 'amber-orange', locale: 'ar' }),
    );
    dark = true;
    act(() => {
      for (const fn of listeners) fn(); // the operating system flips to dark mode
    });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
      theme: 'dark',
      palette: 'amber-orange',
      locale: 'ar',
    });
    vi.unstubAllGlobals();
  });
});
