import type { Locale, Palette } from '@portfolio/types';
import { Moon, Sun } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';
import { usePreferences } from './PreferencesProvider';

export interface ThemeToggleLabels {
  switchToLight: string;
  switchToDark: string;
}

/** One button. The icon and label describe the action it will perform (sun while dark, moon while light). */
export function ThemeToggle({
  labels,
  className,
}: {
  labels: ThemeToggleLabels;
  className?: string;
}) {
  const { theme, toggleTheme } = usePreferences();
  const label = theme === 'dark' ? labels.switchToLight : labels.switchToDark;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={cn('group', className)}
    >
      {theme === 'dark' ? (
        <Sun
          aria-hidden="true"
          className="transition-transform duration-500 motion-safe:group-hover:rotate-90"
        />
      ) : (
        <Moon
          aria-hidden="true"
          className="transition-transform duration-500 motion-safe:group-hover:-rotate-12"
        />
      )}
    </Button>
  );
}

export interface PaletteSwitcherLabels {
  group: string;
  options: Record<Palette, string>;
}

/** R G B of each palette's main accent, used for the hover glow on its swatch. */
const SWATCH_GLOW: Record<Palette, string> = {
  'purple-pink': '167 139 250',
  'amber-orange': '230 167 86',
};

const SWATCH: Record<Palette, string> = {
  'purple-pink': 'linear-gradient(135deg,#a78bfa,#ec78b9)',
  'amber-orange': 'linear-gradient(135deg,#e6a756,#ff8066)',
};

/** Purple first (the default), then orange, then back to purple. */
const NEXT_PALETTE: Record<Palette, Palette> = {
  'purple-pink': 'amber-orange',
  'amber-orange': 'purple-pink',
};

/**
 * One round button showing the current colors. Each click switches to the other palette. Its label names the palette
 * it will switch to (the color itself is never the only signal).
 */
export function PaletteSwitcher({
  labels,
  className,
}: {
  labels: PaletteSwitcherLabels;
  className?: string;
  /** Kept so existing places need no change; a single button looks the same either way. */
  orientation?: 'horizontal' | 'vertical';
}) {
  const { palette, setPalette } = usePreferences();
  const next = NEXT_PALETTE[palette];
  const label = `${labels.group}: ${labels.options[next]}`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        setPalette(next);
      }}
      style={{
        backgroundImage: SWATCH[palette],
        ['--swatch-glow' as string]: SWATCH_GLOW[palette],
      }}
      className={cn(
        'size-7 rounded-full border-2 border-transparent ring-2 ring-foreground ring-offset-2 ring-offset-background transition-[transform,box-shadow] duration-200 hover:shadow-[0_0_16px_2px_rgb(var(--swatch-glow)/0.7)] motion-safe:hover:scale-125',
        className,
      )}
    />
  );
}

export interface LanguageSwitcherLabels {
  group: string;
}

/** Each language is named in its own language, so the label is right whichever page language is active. */
const LANGUAGES: Record<Locale, { flag: string; code: string; name: string }> = {
  en: { flag: '🇬🇧', code: 'EN', name: 'English' },
  ar: { flag: '🇧🇭', code: 'AR', name: 'العربية' },
};

/**
 * One button showing the current language (English first). Each click switches to the other one. Its label names the
 * language it will switch to, in that language.
 */
export function LanguageSwitcher({
  className,
  orientation = 'horizontal',
}: {
  labels?: LanguageSwitcherLabels;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}) {
  const { locale, setLocale } = usePreferences();
  const next: Locale = locale === 'en' ? 'ar' : 'en';
  const { flag, code } = LANGUAGES[locale];
  return (
    <button
      type="button"
      lang={next}
      aria-label={LANGUAGES[next].name}
      title={LANGUAGES[next].name}
      onClick={() => {
        setLocale(next);
      }}
      className={cn(
        'fx-neon inline-flex items-center rounded-full border-2 font-medium',
        orientation === 'vertical'
          ? 'w-full flex-col gap-0 px-2 py-1 text-[11px] leading-tight'
          : 'gap-1.5 px-3 py-1.5 text-sm',
        className,
      )}
    >
      <span aria-hidden="true">{flag}</span>
      <span aria-hidden="true">{code}</span>
    </button>
  );
}
