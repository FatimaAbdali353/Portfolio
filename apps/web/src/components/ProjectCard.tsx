import { Button, cn, usePreferences } from '@portfolio/ui';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { LocalizedText, resolveLocalized, useLocalizedString } from '../i18n/localized';
import { techIcon } from './techIcons';
import { projectIcon, projectYear } from './projectMeta';

/**
 * A project card: icon badge, title, a code-style line (kind, year), the short description, technology chips with
 * their logos, and a View details button. The cards of one row line their chips and buttons up along the bottom.
 */
export function ProjectCard({ item, onOpen }: { item: PublicItem<'project'>; onOpen: () => void }) {
  const t = useDictionary();
  const text = useLocalizedString();
  const { locale } = usePreferences();
  const { data } = item;
  const Icon = projectIcon(data.categories);
  const year = projectYear(data.date);
  const kind = resolveLocalized(data.kind, locale);
  const meta = [kind.missing ? data.categories.join(', ') : kind.text, year]
    .filter(Boolean)
    .join(' · ');
  const title = text(data.title);

  return (
    <article className={cn('fx-card fx-scan flex h-full flex-col gap-5 rounded-3xl p-6 sm:p-8')}>
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex size-14 shrink-0 items-center justify-center rounded-full border border-border bg-background text-foreground"
        >
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-semibold leading-snug">
            <LocalizedText value={data.title} />
          </h3>
          {meta ? <p className="mt-1 font-mono text-sm text-muted">{meta}</p> : null}
        </div>
        <span className="shrink-0 rounded-full border border-border-strong px-3 py-1 text-xs font-medium">
          {t.projects.status[data.status]}
        </span>
      </header>

      <p className="line-clamp-4 text-lg leading-relaxed text-foreground/90">
        <LocalizedText value={data.shortDescription} />
      </p>

      <div className="mt-auto space-y-5">
        {data.technologies.length > 0 ? (
          <ul aria-label={t.projects.technologies} className="flex flex-wrap gap-2.5">
            {data.technologies.map((tech) => {
              const TechIcon = techIcon(tech.icon);
              return (
                <li
                  key={tech.name}
                  dir="ltr"
                  className="inline-flex items-center gap-2 rounded-full border border-border-strong px-3.5 py-1.5 font-mono text-sm"
                >
                  <TechIcon aria-hidden="true" className="size-4 shrink-0" />
                  {tech.name}
                </li>
              );
            })}
          </ul>
        ) : null}
        <Button
          onClick={onOpen}
          aria-label={title ? `${t.projects.viewDetails}: ${title}` : t.projects.viewDetails}
          className="h-12 w-full rounded-xl"
        >
          {t.projects.viewDetails}
        </Button>
      </div>
    </article>
  );
}
