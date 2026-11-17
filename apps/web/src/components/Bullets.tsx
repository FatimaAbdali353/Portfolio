import { usePreferences } from '@portfolio/ui';
import { LocalizedText, resolveLocalized } from '../i18n/localized';

/** One line of text per bullet; a missing translation shows the note once, not once per line. */
export function Bullets({
  value,
  heading,
}: {
  value: { en: string; ar: string };
  heading: string;
}) {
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
        <ul className="space-y-1.5 text-[0.95rem] leading-relaxed text-foreground/90">
          {text
            .split('\n')
            .filter((line) => line.trim() !== '')
            .map((line, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden="true" className="fx-dot mt-2.5 size-1.5 shrink-0 rounded-full" />
                <span>{line}</span>
              </li>
            ))}
        </ul>
      )}
    </section>
  );
}
