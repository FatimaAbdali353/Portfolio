import { Button, cn, usePreferences } from '@portfolio/ui';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { LocalizedText, resolveLocalized, useLocalizedString } from '../i18n/localized';
import { StatusBadge } from './StatusBadge';
import { TechChips } from './TechChips';
import { categoriesLabel, projectIcon, projectYear } from './projectMeta';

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
  const meta = [
    kind.missing
      ? categoriesLabel(data.categories, t.projects.categoryNames, t.projects.separator)
      : kind.text,
    year,
  ]
    .filter(Boolean)
    .join(' · ');
  const title = text(data.title);

  return (
    <article className={cn('fx-card fx-scan flex h-full flex-col gap-5 rounded-3xl p-5 sm:p-6')}>
      <header className="flex items-start gap-4">
        <span aria-hidden="true" className="fx-ring shrink-0">
          <span className="flex size-11 items-center justify-center rounded-full bg-background text-foreground">
            <Icon className="size-5" />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold leading-snug">
            <LocalizedText value={data.title} />
          </h2>
          {meta ? <p className="mt-1 font-mono text-[0.8125rem] text-muted">{meta}</p> : null}
        </div>
        <StatusBadge status={data.status} />
      </header>

      <p className="line-clamp-4 text-[0.95rem] leading-relaxed text-foreground/90">
        <LocalizedText value={data.shortDescription} />
      </p>

      <div className="mt-auto space-y-5">
        <TechChips technologies={data.technologies} />
        <Button
          onClick={onOpen}
          aria-label={title ? `${t.projects.viewDetails}: ${title}` : t.projects.viewDetails}
          className="h-11 w-full rounded-xl"
        >
          {t.projects.viewDetails}
        </Button>
      </div>
    </article>
  );
}
