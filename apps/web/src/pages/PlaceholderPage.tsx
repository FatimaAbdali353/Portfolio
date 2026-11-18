import { PageMeta } from '../PageMeta';
import type { RouteKey } from '../routes';
import { useDictionary } from '../i18n';

/** Stand-in until the real page is built in Phase 4. */
export function PlaceholderPage({ routeKey }: { routeKey: RouteKey }) {
  const t = useDictionary();
  const title = t.nav[routeKey];
  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-3xl py-10">
      <PageMeta {...(routeKey === 'home' ? {} : { page: title })} />
      <h1 id="page-title" className="fx-title font-display text-3xl font-bold sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 text-muted">{t.placeholder}</p>
    </section>
  );
}
