import { LanguageSwitcher, PaletteSwitcher, ThemeToggle, usePreferences } from '@portfolio/ui';
import { Wrench } from 'lucide-react';
import { useDisplayName } from '../api/siteSettings';
import { ParticleBackground } from '../effects/ParticleBackground';
import { useDictionary } from '../i18n';
import { resolveLocalized } from '../i18n/localized';
import { pageTitle } from '../site';
import type { Localized } from '@portfolio/types';

/**
 * Shown instead of the whole website while the owner has maintenance mode on. The owner's own message is used when it exists in
 * the visitor's language, otherwise a friendly built-in one (never the other language). Search engines are asked not to index it.
 */
export function MaintenancePage({ message }: { message: Localized | undefined }) {
  const t = useDictionary();
  const { locale } = usePreferences();
  const name = useDisplayName();
  const custom = resolveLocalized(message, locale).text;
  return (
    <>
      <title>{pageTitle(t.maintenance.title, name, t.siteWord)}</title>
      <meta name="robots" content="noindex" />
      <ParticleBackground />
      <div className="absolute end-4 top-4 z-10 flex items-center gap-3">
        <PaletteSwitcher labels={t.palette} />
        <ThemeToggle labels={t.theme} />
        <LanguageSwitcher labels={t.language} />
      </div>
      <main id="main" className="relative grid min-h-dvh place-items-center px-4 py-20">
        <section
          aria-labelledby="maintenance-title"
          className="fx-card fx-scan max-w-lg space-y-5 rounded-3xl p-8 text-center sm:p-10"
        >
          <span aria-hidden="true" className="fx-ring mx-auto block w-fit">
            <span className="flex size-16 items-center justify-center rounded-full bg-background">
              <Wrench className="size-7" />
            </span>
          </span>
          <h1
            id="maintenance-title"
            className="fx-title mx-auto font-display text-3xl font-bold sm:text-4xl"
          >
            {t.maintenance.title}
          </h1>
          <p className="whitespace-pre-line text-foreground/90">{custom || t.maintenance.body}</p>
          <p className="font-mono text-sm text-muted">{name}</p>
        </section>
      </main>
    </>
  );
}
