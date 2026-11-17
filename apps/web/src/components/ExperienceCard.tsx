import { usePreferences } from '@portfolio/ui';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { formatDuration, formatMonthYear, monthsBetween } from '../i18n/dates';
import { LocalizedText, resolveLocalized } from '../i18n/localized';
import { experienceIcon } from './experienceMeta';

/** One line of text per bullet; a missing translation shows the note once, not once per line. */
function Bullets({ value, heading }: { value: { en: string; ar: string }; heading: string }) {
  const { locale } = usePreferences();
  const { text, missing } = resolveLocalized(value, locale);
  if (value.en.trim() === '' && value.ar.trim() === '') return null; // nothing written in either language: no heading
  return (
    <section className="space-y-2">
      <h4 className="font-display text-base font-semibold">{heading}</h4>
      {missing ? (
        <p>
          <LocalizedText value={value} />
        </p>
      ) : (
        <ul className="space-y-1.5 text-lg leading-relaxed text-foreground/90">
          {text
            .split('\n')
            .filter((line) => line.trim() !== '')
            .map((line, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-3 size-1.5 shrink-0 rounded-full bg-primary"
                />
                <span>{line}</span>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}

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
    <article className="fx-card fx-scan flex flex-col gap-5 rounded-3xl p-6 sm:p-8">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground"
        >
          <Icon className="size-6" />
        </span>
        <div className="min-w-0">
          <h3 className="font-display text-xl font-semibold leading-snug">
            <LocalizedText value={data.role} />
          </h3>
          <p className="mt-1 font-mono text-sm text-muted">
            <LocalizedText value={data.organization} />
          </p>
        </div>
      </header>

      <ul className="flex flex-wrap gap-2.5">
        {chips.map((chip) => (
          <li
            key={chip}
            dir="auto"
            className="inline-flex items-center rounded-full border border-border-strong px-3.5 py-1.5 font-mono text-sm"
          >
            {chip}
          </li>
        ))}
      </ul>

      {data.description.en.trim() !== '' || data.description.ar.trim() !== '' ? (
        <p className="whitespace-pre-line text-lg leading-relaxed text-foreground/90">
          <LocalizedText value={data.description} />
        </p>
      ) : null}
      <Bullets value={data.responsibilities} heading={t.experience.responsibilities} />
      <Bullets value={data.achievements} heading={t.experience.achievements} />
    </article>
  );
}
