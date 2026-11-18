import { usePreferences } from '@portfolio/ui';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { formatDuration, formatMonthYear, monthsBetween } from '../i18n/dates';
import { LocalizedText } from '../i18n/localized';
import { Bullets } from './Bullets';
import { experienceIcon } from './experienceMeta';

/** An experience as a card in the same style as the project cards: icon badge, role, organization, chips for type, dates and duration. */
export function ExperienceCard({ item }: { item: PublicItem<'experience'> }) {
  const t = useDictionary();
  const { locale } = usePreferences();
  const { data } = item;
  const Icon = experienceIcon(data.type);
  const dates = `${formatMonthYear(data.startDate, locale)} – ${data.endDate ? formatMonthYear(data.endDate, locale) : t.experience.present}`;
  const duration = formatDuration(monthsBetween(data.startDate, data.endDate), locale);
  const chips = [data.type ? t.experience.types[data.type] : '', dates, duration].filter(Boolean);

  return (
    <article className="fx-card fx-scan flex flex-col gap-5 rounded-3xl p-5 sm:p-6">
      <header className="flex items-start gap-4">
        <span aria-hidden="true" className="fx-ring shrink-0">
          <span className="flex size-11 items-center justify-center rounded-full bg-background text-foreground">
            <Icon className="size-5" />
          </span>
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold leading-snug">
            <LocalizedText value={data.role} />
          </h2>
          <p className="mt-1 font-mono text-[0.8125rem] text-muted">
            <LocalizedText value={data.organization} />
          </p>
        </div>
      </header>

      <ul className="flex flex-wrap gap-2.5">
        {chips.map((chip) => (
          <li
            key={chip}
            dir="auto"
            className="inline-flex items-center rounded-full border border-border-strong px-3 py-1 font-mono text-[0.8125rem]"
          >
            {chip}
          </li>
        ))}
      </ul>

      {data.description.en.trim() !== '' || data.description.ar.trim() !== '' ? (
        <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-foreground/90">
          <LocalizedText value={data.description} />
        </p>
      ) : null}
      <Bullets value={data.responsibilities} heading={t.experience.responsibilities} />
      <Bullets value={data.achievements} heading={t.experience.achievements} />
    </article>
  );
}
