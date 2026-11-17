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
  'amber-orange': 'linear-gradient(135deg,#e6a756,#d97757)',
};

/** Two swatches. Selection is shown by a ring AND aria-pressed, never by color alone. */
export function PaletteSwitcher({
  labels,
  className,
  orientation = 'horizontal',
}: {
  labels: PaletteSwitcherLabels;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}) {
  const { palette, setPalette } = usePreferences();
  return (
    <div
      role="group"
      aria-label={labels.group}
      className={cn('flex items-center gap-2', orientation === 'vertical' && 'flex-col', className)}
    >
      {(Object.keys(SWATCH) as Palette[]).map((option) => {
        const active = palette === option;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            aria-label={labels.options[option]}
            title={labels.options[option]}
            onClick={() => {
              setPalette(option);
            }}
            style={{
              backgroundImage: SWATCH[option],
              ['--swatch-glow' as string]: SWATCH_GLOW[option],
            }}
            className={cn(
              'size-7 rounded-full border-2 border-transparent transition-[transform,box-shadow] duration-200 hover:shadow-[0_0_16px_2px_rgb(var(--swatch-glow)/0.7)] motion-safe:hover:scale-125',
              active && 'ring-2 ring-foreground ring-offset-2 ring-offset-background',
            )}
          />
        );
      })}
    </div>
  );
}

export interface LanguageSwitcherLabels {
  group: string;
}

/** Each language is named in its own language, so the label is right whichever page language is active. */
const LANGUAGES: { locale: Locale; flag: string; code: string; name: string }[] = [
  { locale: 'en', flag: '🇬🇧', code: 'EN', name: 'English' },
  { locale: 'ar', flag: '🇧🇭', code: 'AR', name: 'العربية' },
];

export function LanguageSwitcher({
  labels,
  className,
  orientation = 'horizontal',
}: {
  labels: LanguageSwitcherLabels;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}) {
  const { locale, setLocale } = usePreferences();
  return (
    <div
      role="group"
      aria-label={labels.group}
      className={cn('flex items-center gap-1', orientation === 'vertical' && 'flex-col', className)}
    >
      {LANGUAGES.map(({ locale: option, flag, code, name }) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-label={name}
          aria-pressed={locale === option}
          onClick={() => {
            setLocale(option);
          }}
          className={cn(
            'inline-flex items-center rounded-full border-2 font-medium',
            orientation === 'vertical'
              ? 'w-full flex-col gap-0 px-2 py-1 text-[11px] leading-tight'
              : 'gap-1.5 px-3 py-1.5 text-sm',
            // The chosen language is the neon pill; the other is a quiet button that lights up on hover.
            locale === option ? 'fx-neon' : 'fx-lit text-foreground',
          )}
        >
          <span aria-hidden="true">{flag}</span>
          <span aria-hidden="true">{code}</span>
        </button>
      ))}
    </div>
  );
}
