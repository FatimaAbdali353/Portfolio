import { Button } from '@portfolio/ui';
import { useState } from 'react';
import type { AdminEntry } from '../api/client';
import { useDeleteForever, useRestoreFromTrash, useTrash } from '../api/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TYPES } from '../content/config';
import { describeEntry } from '../content/describe';

/** Everything moved to the Trash. Items can be restored; "Delete forever" asks first and cannot be undone. */
export function TrashPage() {
  const trash = useTrash();
  const restore = useRestoreFromTrash();
  const forever = useDeleteForever();
  const [doomed, setDoomed] = useState<AdminEntry | null>(null);
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">Trash</h1>
      <p className="text-muted">
        Items in the Trash are not on the website. Restore one to bring it back as it was.
      </p>
      {trash.isPending ? <p role="status">Loading…</p> : null}
      {trash.isError ? <p role="alert">Could not load the Trash. Please try again.</p> : null}
      {trash.data?.length === 0 ? (
        <p className="rounded-2xl border border-border p-6 text-muted">The Trash is empty.</p>
      ) : null}
      <ul className="space-y-3">
        {trash.data?.map((entry) => {
          const { title } = describeEntry(entry);
          return (
            <li
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4"
            >
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted">{TYPES[entry.type].singular}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={restore.isPending}
                  onClick={() => {
                    restore.mutate(entry.id);
                  }}
                  aria-label={`Restore ${title}`}
                >
                  Restore
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDoomed(entry);
                  }}
                  aria-label={`Delete ${title} forever`}
                >
                  Delete forever
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={doomed !== null}
        title="Delete forever?"
        description={
          doomed
            ? `“${describeEntry(doomed).title}” and its history will be permanently deleted. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete forever"
        busy={forever.isPending}
        onConfirm={() => {
          if (doomed)
            forever.mutate(doomed.id, {
              onSettled: () => {
                setDoomed(null);
              },
            });
        }}
        onCancel={() => {
          setDoomed(null);
        }}
      />
    </section>
  );
}
