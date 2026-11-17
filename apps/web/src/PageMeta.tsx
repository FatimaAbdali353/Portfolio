import { useDisplayName } from './api/siteSettings';
import { useDictionary } from './i18n';
import { pageTitle } from './site';

/** React 19 moves <title> and <meta> into <head> automatically, so each page just renders this. */
export function PageMeta({ page, description }: { page?: string; description?: string }) {
  const name = useDisplayName();
  const t = useDictionary();
  return (
    <>
      <title>{pageTitle(page, name, t.siteWord)}</title>
      {description ? <meta name="description" content={description} /> : null}
    </>
  );
}
