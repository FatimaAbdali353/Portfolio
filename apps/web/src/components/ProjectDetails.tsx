import { Button } from '@portfolio/ui';
import { ExternalLink } from 'lucide-react';
import { FaGithub } from 'react-icons/fa';
import type { PublicItem } from '../api/client';
import { useDictionary } from '../i18n';
import { LocalizedText, resolveLocalized, useLocalizedString } from '../i18n/localized';
import { Modal } from './Modal';
import { ProjectGallery } from './ProjectGallery';
import { StatusBadge } from './StatusBadge';
import { TechChips } from './TechChips';
import { categoriesLabel, projectYear } from './projectMeta';
import { usePreferences } from '@portfolio/ui';

const hasText = (value: { en: string; ar: string }) =>
  value.en.trim() !== '' || value.ar.trim() !== '';

/** The full project: screenshots to browse, description, features, role, challenges, technologies, and both links. */
export function ProjectDetails({
  item,
  open,
  onOpenChange,
}: {
  item: PublicItem<'project'> | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useDictionary();
  const text = useLocalizedString();
  const { locale } = usePreferences();
  if (!item) return null;
  const { data } = item;
  const title = text(data.title) || t.content.notTranslated;
  const kind = resolveLocalized(data.kind, locale);
  const meta = [
    kind.missing
      ? categoriesLabel(data.categories, t.projects.categoryNames, t.projects.separator)
      : kind.text,
    projectYear(data.date),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title}>
      <div className="space-y-7">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={data.status} />
          {meta ? <span className="font-mono text-sm text-muted">{meta}</span> : null}
        </div>

        <ProjectGallery media={item.media} title={title} />

        <section aria-labelledby="pd-about" className="space-y-2">
          <h3 id="pd-about" className="font-display text-base font-semibold">
            {t.projects.about}
          </h3>
          <p className="whitespace-pre-line text-[0.95rem] leading-relaxed text-foreground/90">
            <LocalizedText value={data.description} />
          </p>
        </section>

        {data.features.length > 0 ? (
          <section aria-labelledby="pd-features" className="space-y-2">
            <h3 id="pd-features" className="font-display text-base font-semibold">
              {t.projects.features}
            </h3>
            <ul className="list-disc space-y-1 ps-6 marker:text-primary">
              {data.features.map((feature, i) => (
                <li key={i}>
                  <LocalizedText value={feature} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {hasText(data.role) ? (
          <section aria-labelledby="pd-role" className="space-y-2">
            <h3 id="pd-role" className="font-display text-base font-semibold">
              {t.projects.role}
            </h3>
            <p className="whitespace-pre-line">
              <LocalizedText value={data.role} />
            </p>
          </section>
        ) : null}

        {hasText(data.challenges) ? (
          <section aria-labelledby="pd-challenges" className="space-y-2">
            <h3 id="pd-challenges" className="font-display text-base font-semibold">
              {t.projects.challenges}
            </h3>
            <p className="whitespace-pre-line">
              <LocalizedText value={data.challenges} />
            </p>
          </section>
        ) : null}

        {data.technologies.length > 0 ? (
          <section className="space-y-3">
            <h3 className="font-display text-base font-semibold">{t.projects.technologies}</h3>
            <TechChips technologies={data.technologies} />
          </section>
        ) : null}

        {/* Both links are always shown: the dashboard refuses to publish a project without valid ones. */}
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="secondary" size="lg">
            <a href={data.githubUrl} target="_blank" rel="noopener noreferrer">
              <FaGithub aria-hidden="true" />
              {t.projects.github}
              <span className="sr-only"> ({t.projects.opensInNewTab})</span>
            </a>
          </Button>
          <Button asChild size="lg">
            <a href={data.liveDemoUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink aria-hidden="true" />
              {t.projects.liveDemo}
              <span className="sr-only"> ({t.projects.opensInNewTab})</span>
            </a>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
