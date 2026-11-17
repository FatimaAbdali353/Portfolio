import { useDisplayName } from './api/siteSettings';
import { pageTitle } from './site';

/** React 19 moves <title> and <meta> into <head> automatically, so each page just renders this. */
export function PageMeta({ page, description }: { page?: string; description?: string }) {
  const name = useDisplayName();
  return (
    <>
      <title>{pageTitle(page, name)}</title>
      {description ? <meta name="description" content={description} /> : null}
    </>
  );
}
