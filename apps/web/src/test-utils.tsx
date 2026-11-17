import { PreferencesProvider } from '@portfolio/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';

interface MediaOptions {
  reducedMotion?: boolean;
  /** A mouse-like device (can hover, precise pointer). */
  desktop?: boolean;
  dark?: boolean;
}

/** Fakes the browser's media queries and the few browser features jsdom does not provide. */
export function stubBrowser({
  reducedMotion = true,
  desktop = false,
  dark = false,
}: MediaOptions = {}) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion')
      ? reducedMotion
      : query.includes('hover: hover')
        ? desktop
        : query.includes('pointer: fine')
          ? desktop
          : query.includes('pointer: coarse')
            ? !desktop
            : query.includes('prefers-color-scheme: dark')
              ? dark
              : false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  Element.prototype.scrollIntoView = vi.fn();
  const scrollTo = vi.fn();
  window.scrollTo = scrollTo;
  const context = new Proxy({}, { get: () => () => undefined, set: () => true });
  HTMLCanvasElement.prototype.getContext = (() =>
    context) as unknown as HTMLCanvasElement['getContext'];
  return { scrollTo };
}

export function renderAt(path: string, ui: ReactElement, locale?: 'en' | 'ar') {
  if (locale)
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale }),
    );
  return render(withProviders(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>));
}

/** A fresh query cache per test (no retries), so one test's data can never leak into the next. */
export function withProviders(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  return (
    <QueryClientProvider client={client}>
      <PreferencesProvider>{ui}</PreferencesProvider>
    </QueryClientProvider>
  );
}
