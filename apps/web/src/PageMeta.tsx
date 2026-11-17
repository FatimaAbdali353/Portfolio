import { useInRouterContext, useLocation } from 'react-router';
import { useDisplayName, useSiteSettings } from './api/siteSettings';
import { usePreferences } from '@portfolio/ui';
import { useDictionary } from './i18n';
import { format } from './i18n/format';
import { resolveLocalized } from './i18n/localized';
import { SITE_DESCRIPTION, cleanSiteUrl } from './seo/build';
import { pageTitle } from './site';

/** The public address of the website, when the build knows it (for the canonical address). */
const SITE_URL = cleanSiteUrl(import.meta.env.VITE_SITE_URL as string | undefined);

function Canonical() {
  const { pathname } = useLocation();
  if (!SITE_URL) return null;
  return (
    <link
      rel="canonical"
      href={`${SITE_URL}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}`}
    />
  );
}

/**
 * React 19 moves <title>, <meta> and <link> into <head> automatically, so each page just renders this.
 * The description is, in order: the one given, the page's own description from the dictionary, the owner's intro, a built-in one.
 */
export function PageMeta({
  page,
  description,
  metaKey,
}: {
  page?: string;
  description?: string;
  metaKey?: keyof ReturnType<typeof useDictionary>['meta'];
}) {
  const name = useDisplayName();
  const t = useDictionary();
  const { locale } = usePreferences();
  const settings = useSiteSettings();
  const inRouter = useInRouterContext();
  const fallback =
    resolveLocalized(settings.value('hero_intro'), locale).text ||
    resolveLocalized(settings.value('tagline'), locale).text ||
    SITE_DESCRIPTION;
  const text = description || (metaKey ? format(t.meta[metaKey], { name }) : fallback);
  return (
    <>
      <title>{pageTitle(page, name, t.siteWord)}</title>
      <meta name="description" content={text} />
      {inRouter ? <Canonical /> : null}
    </>
  );
}
