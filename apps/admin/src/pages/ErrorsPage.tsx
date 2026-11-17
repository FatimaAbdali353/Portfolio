import { Button } from '@portfolio/ui';
import { useState } from 'react';
import { useClearErrors, useErrors } from '../api/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';

const when = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Unexpected errors from the public website: technical details only (no visitor data, no query strings). */
export function ErrorsPage() {
  const errors = useErrors();
  const clear = useClearErrors();
  const [asking, setAsking] = useState(false);
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Website errors</h1>
        {errors.data && errors.data.length > 0 ? (
          <Button
            variant="secondary"
            onClick={() => {
              setAsking(true);
            }}
          >
            Clear all
          </Button>
        ) : null}
      </div>
      <p className="text-muted">
        Problems the website reported when something unexpected broke. The newest are first (up to
        100).
      </p>
      {errors.isPending ? <p role="status">Loading…</p> : null}
      {errors.isError ? <p role="alert">Could not load the errors. Please try again.</p> : null}
      {errors.data?.length === 0 ? (
        <p className="rounded-2xl border border-border p-6 text-muted">
          No errors have been reported. 🎉
        </p>
      ) : null}
      <ul className="space-y-3">
        {errors.data?.map((error) => (
          <li key={error.id} className="space-y-1 rounded-xl border border-border px-4 py-3">
            <p className="font-medium">{error.message}</p>
            <p className="text-sm text-muted">
              {error.page ? <span dir="ltr">{error.page}</span> : 'Unknown page'} ·{' '}
              {when(error.createdAt)}
            </p>
            {error.stack ? (
              <details className="text-sm">
                <summary className="cursor-pointer text-muted">Technical details</summary>
                <pre
                  dir="ltr"
                  className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-surface p-3 text-xs"
                >
                  {error.stack}
                </pre>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asking}
        title="Clear all errors?"
        description="Every logged error is permanently removed. New ones will still be recorded."
        confirmLabel="Clear all"
        busy={clear.isPending}
        onConfirm={() => {
          clear.mutate(undefined, {
            onSettled: () => {
              setAsking(false);
            },
          });
        }}
        onCancel={() => {
          setAsking(false);
        }}
      />
    </section>
  );
}
