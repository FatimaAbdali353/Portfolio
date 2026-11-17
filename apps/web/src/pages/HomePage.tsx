import { Button, usePreferences } from '@portfolio/ui';
import { ArrowRight, Mail } from 'lucide-react';
import { Link } from 'react-router';
import { useDisplayName, useSiteSettings } from '../api/siteSettings';
import { Appear } from '../components/Appear';
import { Skeleton } from '../components/DataState';
import { RotatingTitle } from '../components/RotatingTitle';
import { useDictionary } from '../i18n';
import { format } from '../i18n/format';
import { LocalizedText, resolveLocalized } from '../i18n/localized';
import { PageMeta } from '../PageMeta';
import { PersonJsonLd } from '../seo/PersonJsonLd';

/** The first page: name, rotating job titles, a short intro, two buttons, and the portrait blended into the background. */
export function HomePage() {
  const t = useDictionary();
  const { locale } = usePreferences();
  const name = useDisplayName();
  const settings = useSiteSettings();
  const intro = settings.value('hero_intro');
  const titles = settings.titles
    .map((title) => resolveLocalized(title, locale))
    .filter((title) => !title.missing)
    .map((title) => title.text);

  return (
    <section
      aria-labelledby="page-title"
      className="relative mx-auto flex min-h-[calc(100dvh-11rem)] max-w-6xl items-center py-10 lg:min-h-[calc(100dvh-6rem)]"
    >
      <PageMeta
        description={
          resolveLocalized(intro, locale).text ||
          resolveLocalized(settings.value('tagline'), locale).text
        }
      />

      <PersonJsonLd
        name={name}
        jobTitle={titles[0]}
        description={resolveLocalized(intro, locale).text || undefined}
      />

      <div className="pointer-events-none absolute inset-y-0 end-0 w-[85%] opacity-35 sm:w-[62%] lg:w-[54%] lg:opacity-100">
        <div className="fx-portrait absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgb(var(--glow)/0.28),transparent_62%),radial-gradient(ellipse_at_70%_70%,rgb(var(--glow-2)/0.22),transparent_60%)]" />
        <img
          src="/portrait.webp"
          alt={format(t.home.portraitAlt, { name })}
          width={1039}
          height={1650}
          decoding="async"
          fetchPriority="high"
          className="fx-portrait relative size-full object-contain object-bottom"
        />
      </div>

      <div className="relative z-10 max-w-xl space-y-5">
        <Appear>
          <p className="font-mono text-sm text-muted">{t.home.greeting}</p>
        </Appear>
        <Appear delay={0.12}>
          <h1
            id="page-title"
            className="fx-title font-display text-5xl font-bold leading-tight sm:text-6xl"
          >
            {name}
          </h1>
        </Appear>
        <Appear delay={0.26}>
          <RotatingTitle titles={titles} />
        </Appear>
        <Appear delay={0.4}>
          {settings.query.isPending ? (
            <Skeleton className="h-12 max-w-prose" />
          ) : intro ? (
            <p className="max-w-prose text-[0.95rem] leading-relaxed text-foreground/90 sm:text-base">
              <LocalizedText value={intro} />
            </p>
          ) : null}
        </Appear>
        <Appear delay={0.54} className="flex flex-wrap gap-4 pt-2">
          <Button asChild size="lg">
            <Link to="/projects">
              {t.home.viewProjects}
              <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/contact">
              <Mail aria-hidden="true" className="size-4" />
              {t.home.contactMe}
            </Link>
          </Button>
        </Appear>
      </div>
    </section>
  );
}
