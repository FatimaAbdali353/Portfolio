import type { Locale } from '@portfolio/types';

export function getDirection(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function parseCsv(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Lists JSON paths of {en, ar} pairs where exactly one language is filled in
 * (spec section 12: the dashboard must identify missing translations).
 */
export function findMissingTranslations(value: unknown, path = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => findMissingTranslations(item, `${path}[${index}]`));
  }
  if (value === null || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 2 && typeof record.en === 'string' && typeof record.ar === 'string') {
    const filled = [record.en, record.ar].filter((text) => text.trim() !== '').length;
    return filled === 1 ? [path || '(root)'] : [];
  }
  return keys.flatMap((key) =>
    findMissingTranslations(record[key], path === '' ? key : `${path}.${key}`),
  );
}
