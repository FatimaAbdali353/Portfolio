import type { Locale } from '@portfolio/types';

/** Arabic dates and numbers use Latin digits (2026, not ٢٠٢٦), like the rest of the site. */
const intlLocale = (locale: Locale) => (locale === 'ar' ? 'ar-u-nu-latn' : 'en');

function parts(iso: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  return m ? { year: Number(m[1]), month: Number(m[2]) } : null;
}

/** "2026-02-01" becomes "Feb 2026" (or the Arabic month name). */
export function formatMonthYear(iso: string, locale: Locale): string {
  const p = parts(iso);
  if (!p) return iso;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(p.year, p.month - 1, 1)));
}

/** Whole months covered, counting both the first and the last month (Feb to May is 4). No end date means "until now". */
export function monthsBetween(
  startIso: string,
  endIso: string | undefined,
  now: Date = new Date(),
): number {
  const start = parts(startIso);
  const end = endIso ? parts(endIso) : { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
  if (!start || !end) return 0;
  return Math.max(1, (end.year - start.year) * 12 + (end.month - start.month) + 1);
}

/** 21 becomes "1 year and 9 months" (or the Arabic equivalent). */
export function formatDuration(totalMonths: number, locale: Locale): string {
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const unit = (value: number, name: 'year' | 'month') =>
    new Intl.NumberFormat(intlLocale(locale), {
      style: 'unit',
      unit: name,
      unitDisplay: 'long',
    }).format(value);
  const pieces = [
    years > 0 ? unit(years, 'year') : '',
    months > 0 ? unit(months, 'month') : '',
  ].filter(Boolean);
  return new Intl.ListFormat(intlLocale(locale), { style: 'long', type: 'conjunction' }).format(
    pieces,
  );
}
