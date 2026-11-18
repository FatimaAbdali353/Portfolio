import type { Locale, Localized } from '@portfolio/types';
import { usePreferences } from '@portfolio/ui';
import { useDictionary } from '.';

/**
 * Picks the visitor's language from a {en, ar} pair. An empty text in the chosen language counts as MISSING:
 * the other language is never silently shown instead (translations are written by hand, not guessed).
 */
export function resolveLocalized(
  value: Localized | undefined,
  locale: Locale,
): { text: string; missing: boolean } {
  const text = value?.[locale].trim() ?? '';
  return { text, missing: text === '' };
}

interface Props {
  value: Localized | undefined;
  className?: string;
  /** For proper nouns such as the owner's name: show the other language instead of the "not available" note. */
  fallbackToOther?: boolean;
}

/** Text in the visitor's language, or a small clear note when this item has no translation yet. */
export function LocalizedText({ value, className, fallbackToOther = false }: Props) {
  const { locale } = usePreferences();
  const t = useDictionary();
  const { text, missing } = resolveLocalized(value, locale);
  if (!missing) return <span className={className}>{text}</span>;
  const other = fallbackToOther ? (value?.[locale === 'en' ? 'ar' : 'en'].trim() ?? '') : '';
  if (other)
    return (
      <span className={className} lang={locale === 'en' ? 'ar' : 'en'}>
        {other}
      </span>
    );
  return (
    <span data-missing-translation className="text-sm italic text-muted">
      {t.content.notTranslated}
    </span>
  );
}

/** For places that need a plain string (labels, attributes): the text, or '' when it is missing. */
export function useLocalizedString(): (value: Localized | undefined) => string {
  const { locale } = usePreferences();
  return (value) => resolveLocalized(value, locale).text;
}
