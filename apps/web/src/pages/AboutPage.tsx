import { Button, usePreferences } from '@portfolio/ui';
import { Download } from 'lucide-react';
import { useContent } from '../api/queries';
import { useSiteSettings } from '../api/siteSettings';
import { ABOUT_KINDS, AboutCard } from '../components/AboutCard';
import { Appear } from '../components/Appear';
import { DataState, Skeleton } from '../components/DataState';
import { Reveal } from '../components/Reveal';
import { useDictionary } from '../i18n';
import { LocalizedText, resolveLocalized } from '../i18n/localized';
import { CV_DOWNLOAD_NAME, cvHref } from '../cv';
import { PageMeta } from '../PageMeta';

/** About: the owner's story, up to four info cards (only the ones that are published), and the CV download. */
export function AboutPage() {
  const t = useDictionary();
  const { locale } = usePreferences();
  const settings = useSiteSettings();
  const cards = useContent('about_card');
  const story = settings.value('about_story');
  const paragraphs = resolveLocalized(story, locale)
    .text.split(/\n\s*\n/)
    .filter(Boolean);
  const ordered = ABOUT_KINDS.flatMap((kind) =>
    (cards.data ?? []).filter((c) => c.data.kind === kind),
  );

  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-6xl py-10">
      <PageMeta page={t.nav.about} metaKey="about" />
      <h1 id="page-title" className="fx-title mb-8 font-display text-3xl font-bold sm:text-4xl">
        {t.nav.about}
      </h1>

      <Appear>
        <div className="max-w-3xl space-y-4">
          {settings.query.isPending ? (
            <Skeleton className="h-40" />
          ) : paragraphs.length > 0 ? (
            paragraphs.map((text) => (
              <p
                key={text}
                className="text-base leading-relaxed text-foreground/90 sm:text-[1.05rem]"
              >
                {text}
              </p>
            ))
          ) : story ? (
            <LocalizedText value={story} />
          ) : null}
        </div>
        <div className="mt-8">
          <Button asChild size="lg">
            <a href={cvHref(settings.cvUrl)} download={CV_DOWNLOAD_NAME}>
              <Download aria-hidden="true" className="size-4" />
              {t.about.downloadCv}
            </a>
          </Button>
        </div>
      </Appear>

      <DataState
        query={cards}
        isEmpty={ordered.length === 0}
        empty={<span />}
        skeleton={
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        }
      >
        <ul className="mt-12 grid items-stretch gap-6 md:grid-cols-2">
          {ordered.map((item, index) => (
            <li key={item.id}>
              <Reveal delay={(index % 2) * 0.06} className="h-full">
                <AboutCard item={item} />
              </Reveal>
            </li>
          ))}
        </ul>
      </DataState>
    </section>
  );
}
