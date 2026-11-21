import type { Localized } from '@portfolio/types';
import { usePreferences } from '@portfolio/ui';
import { useMemo } from 'react';
import { SITE } from '../site';
import { useContent } from './queries';

/** The owner's published site settings (name, tagline, intro, rotating titles...), looked up by key. */
export function useSiteSettings() {
  const query = useContent('site_setting');
  return useMemo(() => {
    const items = query.data ?? [];
    const find = (key: string) => items.find((item) => item.data.key === key)?.data;
    const cvUrl = items.find((item) => item.data.key === 'cv')?.media[0]?.previewUrl;
    return {
      query,
      value: (key: string): Localized | undefined => find(key)?.value,
      titles: find('hero_titles')?.values ?? [],
      /** The CV published from the dashboard, if any (otherwise the built-in CV is used). */
      cvUrl,
      /** Maintenance mode: only counts once the settings really arrived (a failed load never hides the website). */
      maintenance: {
        on: query.isSuccess && find('maintenance')?.enabled === true,
        message: find('maintenance')?.value,
      },
    };
  }, [query]);
}

/**
 * The owner's name as plain text. A name is a proper noun, so when it has not been written in the visitor's language
 * the other language is used. Until settings load (or if they cannot), the built-in name is used.
 */
export function useDisplayName(): string {
  const { locale } = usePreferences();
  const { value } = useSiteSettings();
  const name = value('display_name');
  const other = locale === 'en' ? 'ar' : 'en';
  return name?.[locale].trim() || name?.[other].trim() || SITE.name;
}
