import type { Locale, Palette, Theme } from '@portfolio/types';
import { LOCALES, PALETTES } from '@portfolio/types';

export const STORAGE_KEY = 'portfolio:prefs';

export interface Preferences {
  /** `system` follows the operating system until the visitor picks light or dark. */
  theme: Theme | 'system';
  palette: Palette;
  locale: Locale;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  palette: 'purple-pink',
  locale: 'en',
};

const pick = <T extends string>(allowed: readonly T[], value: unknown): T | undefined =>
  allowed.find((item) => item === value);

/** Never throws: bad, partial or missing stored data falls back to defaults field by field. */
export function parsePreferences(raw: string | null): Preferences {
  let data: unknown;
  try {
    data = raw === null ? null : JSON.parse(raw);
  } catch {
    data = null;
  }
  const record = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
  return {
    theme: pick(['system', 'light', 'dark'] as const, record.theme) ?? DEFAULT_PREFERENCES.theme,
    palette: pick(PALETTES, record.palette) ?? DEFAULT_PREFERENCES.palette,
    locale: pick(LOCALES, record.locale) ?? DEFAULT_PREFERENCES.locale,
  };
}

export function resolveTheme(theme: Preferences['theme'], systemPrefersDark: boolean): Theme {
  if (theme === 'system') return systemPrefersDark ? 'dark' : 'light';
  return theme;
}

export const directionOf = (locale: Locale): 'ltr' | 'rtl' => (locale === 'ar' ? 'rtl' : 'ltr');

type ReadableStorage = Pick<Storage, 'getItem'>;
type WritableStorage = Pick<Storage, 'setItem'>;

/** Storage can be blocked (private windows, cleared data), so every access is guarded. */
export function readPreferences(storage?: ReadableStorage): Preferences {
  try {
    return parsePreferences((storage ?? localStorage).getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writePreferences(prefs: Preferences, storage?: WritableStorage): void {
  try {
    (storage ?? localStorage).setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // The page keeps working; the choice just is not remembered.
  }
}

export function applyToDocument(
  root: HTMLElement,
  prefs: Preferences,
  systemPrefersDark: boolean,
): void {
  root.dataset.theme = resolveTheme(prefs.theme, systemPrefersDark);
  root.dataset.palette = prefs.palette;
  root.lang = prefs.locale;
  root.dir = directionOf(prefs.locale);
}

/**
 * Runs from index.html BEFORE the page paints so there is no flash of the wrong theme.
 * Kept in sync with the inline copies by preferences.test.ts.
 */
export const NO_FLASH_SCRIPT =
  "(function(){try{var p=JSON.parse(localStorage.getItem('portfolio:prefs')||'{}');var d=document.documentElement;var t=p.theme==='light'||p.theme==='dark'?p.theme:(window.matchMedia&&matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');var l=p.locale==='ar'?'ar':'en';d.dataset.theme=t;d.dataset.palette=p.palette==='amber-orange'?'amber-orange':'purple-pink';d.lang=l;d.dir=l==='ar'?'rtl':'ltr'}catch(e){}})();";
