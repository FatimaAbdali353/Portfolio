import { Button, cn } from '@portfolio/ui';
import type { ReactNode } from 'react';
import { useDictionary } from '../i18n';

interface QueryLike {
  isPending: boolean;
  isError: boolean;
  refetch: () => unknown;
}

/** Every page shows the same four situations the same way: loading, failed (with retry), empty, or the content. */
export function DataState({
  query,
  isEmpty,
  skeleton,
  empty,
  children,
}: {
  query: QueryLike;
  isEmpty: boolean;
  /** What to show while loading; a calm placeholder block by default. */
  skeleton?: ReactNode;
  /** Replaces the default "Nothing here yet." message. */
  empty?: ReactNode;
  children: ReactNode;
}) {
  const t = useDictionary();
  if (query.isPending) {
    return (
      <div role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t.content.loading}</span>
        {skeleton ?? <Skeleton className="h-40 w-full" />}
      </div>
    );
  }
  if (query.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-3 rounded-2xl border border-border p-5"
      >
        <p>{t.content.error}</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            void query.refetch();
          }}
        >
          {t.content.retry}
        </Button>
      </div>
    );
  }
  if (isEmpty) return <>{empty ?? <p className="text-muted">{t.content.empty}</p>}</>;
  return <>{children}</>;
}

/** A calm placeholder block; it only pulses when motion is allowed. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-2xl bg-surface motion-safe:animate-pulse', className)}
    />
  );
}
