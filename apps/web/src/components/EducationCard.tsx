import { usePreferences } from '@portfolio/ui';
import { GraduationCap } from 'lucide-react';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { formatDuration, formatMonthYear, monthsBetween } from '../i18n/dates';
import { LocalizedText } from '../i18n/localized';
import { Bullets } from './Bullets';

/** A degree or course as a card: qualification, institution, dates and duration, then what was achieved. */
export function EducationCard({ item }: { item: PublicItem<'education'> }) {
  const t = useDictionary();
  const { locale } = usePreferences();
  const { data } = item;
  const dates = `${formatMonthYear(data.startDate, locale)} – ${data.endDate ? formatMonthYear(data.endDate, locale) : t.education.present}`;
  const duration = formatDuration(monthsBetween(data.startDate, data.endDate), locale);
  const hasDescription = data.description.en.trim() !== '' || data.description.ar.trim() !== '';

  return (
    <article className="fx-card fx-scan flex flex-col gap-5 rounded-3xl p-5 sm:p-6">
      <header className="flex items-start gap-4">
        <span aria-hidden="true" className="fx-ring shrink-0">
          <span className="flex size-11 items-center justify-center rounded-full bg-background text-foreground">
            <GraduationCap className="size-5" />
          </span>
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-snug">
            <LocalizedText value={data.qualification} />
          </h2>
          <p className="mt-1 text-[0.9rem] text-muted">
            <LocalizedText value={data.institution} />
          </p>
        </div>
      </header>

      <ul className="flex flex-wrap gap-2.5">
        {[dates, duration].map((chip) => (
          <li
            key={chip}
            dir="auto"
            className="inline-flex items-center rounded-full border border-border-strong px-3 py-1 font-mono text-[0.8125rem]"
          >
            {chip}
          </li>
        ))}
      </ul>

      {hasDescription ? (
        <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-foreground/90">
          <LocalizedText value={data.description} />
        </p>
      ) : null}
      <Bullets value={data.achievements} heading={t.education.achievements} />
      <Bullets value={data.activities} heading={t.education.activities} />
    </article>
  );
}
