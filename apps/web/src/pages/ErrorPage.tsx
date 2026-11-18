import { Button } from '@portfolio/ui';
import { Link } from 'react-router';
import { ErrorArt } from '../components/Illustrations';
import { useDictionary } from '../i18n';

export function ErrorPage({ onRetry }: { onRetry: () => void }) {
  const t = useDictionary();
  return (
    <section
      role="alert"
      aria-labelledby="err-title"
      className="mx-auto flex max-w-xl flex-col items-center gap-6 py-10 text-center"
    >
      <title>{t.error.title}</title>
      <ErrorArt className="w-full max-w-md" />
      <h1 id="err-title" className="font-display text-3xl font-bold sm:text-4xl">
        {t.error.title}
      </h1>
      <p className="max-w-prose text-muted">{t.error.body}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button size="lg" onClick={onRetry}>
          {t.error.retry}
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link to="/">{t.error.home}</Link>
        </Button>
      </div>
    </section>
  );
}
