import { Button } from '@portfolio/ui';
import { Link } from 'react-router';
import { NotFoundArt } from '../components/Illustrations';
import { useDictionary } from '../i18n';
import { PageMeta } from '../PageMeta';

export function NotFound() {
  const t = useDictionary();
  return (
    <section
      aria-labelledby="nf-title"
      className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center"
    >
      <PageMeta page={`${t.notFound.code} · ${t.notFound.title}`} />
      {/* The page does not exist, so search engines should not index it. */}
      <meta name="robots" content="noindex" />
      <NotFoundArt className="w-full max-w-md" />
      <h1 id="nf-title" className="font-display text-3xl font-bold sm:text-4xl">
        {t.notFound.title}
      </h1>
      <p className="max-w-prose text-muted">{t.notFound.body}</p>
      <Button asChild size="lg">
        <Link to="/">{t.notFound.home}</Link>
      </Button>
    </section>
  );
}
