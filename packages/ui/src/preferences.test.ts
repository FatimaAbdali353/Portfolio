// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFERENCES,
  NO_FLASH_SCRIPT,
  STORAGE_KEY,
  applyToDocument,
  parsePreferences,
  readPreferences,
  resolveTheme,
  writePreferences,
} from './preferences';

describe('parsePreferences', () => {
  it('returns defaults for missing, broken or hostile data', () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('{not json')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('"string"')).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('{"theme":"neon","palette":"x","locale":"fr"}')).toEqual(
      DEFAULT_PREFERENCES,
    );
  });
  it('keeps valid fields and defaults the rest', () => {
    expect(parsePreferences('{"theme":"light","locale":"ar"}')).toEqual({
      theme: 'light',
      palette: 'purple-pink',
      locale: 'ar',
    });
  });
});

describe('resolveTheme', () => {
  it('follows the system only while set to system', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('storage', () => {
  it('survives blocked storage without throwing', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readPreferences(blocked)).toEqual(DEFAULT_PREFERENCES);
    expect(() => {
      writePreferences(DEFAULT_PREFERENCES, blocked);
    }).not.toThrow();
  });
  it('round-trips', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    };
    writePreferences({ theme: 'dark', palette: 'amber-orange', locale: 'ar' }, storage);
    expect(readPreferences(storage)).toEqual({
      theme: 'dark',
      palette: 'amber-orange',
      locale: 'ar',
    });
  });
});

describe('applyToDocument', () => {
  it('sets theme, palette, language and direction (RTL for Arabic)', () => {
    const root = document.createElement('html');
    applyToDocument(root, { theme: 'system', palette: 'amber-orange', locale: 'ar' }, true);
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.palette).toBe('amber-orange');
    expect(root.lang).toBe('ar');
    expect(root.dir).toBe('rtl');
    applyToDocument(root, { theme: 'light', palette: 'purple-pink', locale: 'en' }, true);
    expect(root.dataset.theme).toBe('light');
    expect(root.dir).toBe('ltr');
  });
});

describe('no-flash script', () => {
  beforeEach(() => {
    localStorage.clear();
    for (const a of ['data-theme', 'data-palette', 'lang', 'dir'])
      document.documentElement.removeAttribute(a);
  });
  // Intentionally executes the exact script that index.html inlines, to prove how it behaves.
  // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return
  const run = () => new Function(NO_FLASH_SCRIPT)();

  it('applies saved preferences before first paint', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ theme: 'light', palette: 'amber-orange', locale: 'ar' }),
    );
    run();
    const d = document.documentElement;
    expect([d.dataset.theme, d.dataset.palette, d.lang, d.dir]).toEqual([
      'light',
      'amber-orange',
      'ar',
      'rtl',
    ]);
  });
  it('ignores garbage and never throws', () => {
    localStorage.setItem(STORAGE_KEY, '{oops');
    expect(run).not.toThrow();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ theme: 'neon', palette: 'x', locale: 'fr' }),
    );
    run();
    expect(document.documentElement.dataset.palette).toBe('purple-pink');
    expect(document.documentElement.dir).toBe('ltr');
  });
  it('is identical to the copy inlined in both index.html files', () => {
    for (const app of ['web', 'admin']) {
      const html = readFileSync(join(process.cwd(), 'apps', app, 'index.html'), 'utf8');
      expect(html, `apps/${app}/index.html`).toContain(NO_FLASH_SCRIPT);
    }
  });
});
