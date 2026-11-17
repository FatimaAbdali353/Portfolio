import { usePreferences } from '@portfolio/ui';
import { useDisplayName, useSiteSettings } from '../api/siteSettings';
import { useDictionary } from '../i18n';
import { resolveLocalized } from '../i18n/localized';

/** "© 2026 Fatima Hasan. All rights reserved." The name and year come from the settings (built-in values until they load). */
export function Footer() {
  const t = useDictionary();
  const { locale } = usePreferences();
  const settings = useSiteSettings();
  const displayName = useDisplayName();
  const name = resolveLocalized(settings.value('copyright_name'), locale).text || displayName;
  const year =
    resolveLocalized(settings.value('copyright_year'), locale).text ||
    settings.value('copyright_year')?.en.trim() ||
    String(new Date().getFullYear());
  return (
    <footer className="mx-auto mt-16 max-w-6xl border-t border-border pt-6 text-center text-sm text-muted">
      <p dir="auto">
        © {year} {name}. {t.footer.rights}
      </p>
    </footer>
  );
}
