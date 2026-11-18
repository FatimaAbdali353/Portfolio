import type { Locale, Palette, Theme } from '@portfolio/types';
import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Preferences } from './preferences';
import {
  STORAGE_KEY,
  applyToDocument,
  directionOf,
  readPreferences,
  resolveTheme,
  writePreferences,
} from './preferences';

interface PreferencesValue {
  /** The theme actually shown (never "system"). */
  theme: Theme;
  palette: Palette;
  locale: Locale;
  dir: 'ltr' | 'rtl';
  toggleTheme: () => void;
  setPalette: (palette: Palette) => void;
  setLocale: (locale: Locale) => void;
}

const PreferencesContext = createContext<PreferencesValue | null>(null);

const DARK_QUERY = '(prefers-color-scheme: dark)';
const systemDark = () => typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;

/** Theme, palette and language, remembered per visitor. `lockLocale` is used by the English-only admin. */
export function PreferencesProvider({
  children,
  lockLocale,
}: {
  children: ReactNode;
  lockLocale?: Locale;
}) {
  const [prefs, setPrefs] = useState<Preferences>(() => {
    const stored = readPreferences();
    return lockLocale ? { ...stored, locale: lockLocale } : stored;
  });
  const [prefersDark, setPrefersDark] = useState(systemDark);
  // Preferences are saved ONLY when the visitor changes something. Saving on every render (or on a
  // system theme change) could overwrite a newer choice made in another tab or window.
  const shouldSave = useRef(false);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia(DARK_QUERY);
    const onChange = () => {
      setPrefersDark(query.matches);
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);

  useEffect(() => {
    applyToDocument(document.documentElement, prefs, prefersDark);
    if (shouldSave.current) {
      shouldSave.current = false;
      writePreferences(prefs);
    }
  }, [prefs, prefersDark]);

  // Keep other open tabs in step.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      const next = readPreferences();
      setPrefs(lockLocale ? { ...next, locale: lockLocale } : next);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
    };
  }, [lockLocale]);

  const theme = resolveTheme(prefs.theme, prefersDark);
  const toggleTheme = useCallback(() => {
    shouldSave.current = true;
    setPrefs((p) => ({
      ...p,
      theme: resolveTheme(p.theme, prefersDark) === 'dark' ? 'light' : 'dark',
    }));
  }, [prefersDark]);
  const setPalette = useCallback((palette: Palette) => {
    shouldSave.current = true;
    setPrefs((p) => ({ ...p, palette }));
  }, []);
  const setLocale = useCallback(
    (locale: Locale) => {
      if (lockLocale) return;
      shouldSave.current = true;
      setPrefs((p) => ({ ...p, locale }));
    },
    [lockLocale],
  );

  const value = useMemo<PreferencesValue>(
    () => ({
      theme,
      palette: prefs.palette,
      locale: prefs.locale,
      dir: directionOf(prefs.locale),
      toggleTheme,
      setPalette,
      setLocale,
    }),
    [theme, prefs.palette, prefs.locale, toggleTheme, setPalette, setLocale],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesValue {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error('usePreferences must be used inside <PreferencesProvider>');
  return value;
}
