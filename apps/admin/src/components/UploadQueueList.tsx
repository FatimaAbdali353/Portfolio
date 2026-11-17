import { Button } from '@portfolio/ui';
import { X } from 'lucide-react';
import type { QueueRow } from './useUploadQueue';

const STAGE: Record<QueueRow['stage'], string> = {
  preparing: 'Getting ready…',
  uploading: 'Uploading',
  checking: 'Checking the file and making the website copies…',
};

/** One line per file being uploaded or refused. Announced politely for screen readers. */
export function UploadQueueList({
  rows,
  onDismiss,
}: {
  rows: readonly QueueRow[];
  onDismiss: (key: number) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <ul aria-live="polite" className="space-y-2">
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex items-center gap-3 rounded-xl border border-border px-4 py-2 text-sm"
        >
          <span className="min-w-0 flex-1 truncate font-medium">{row.name}</span>
          {row.status === 'error' ? (
            <>
              <span role="alert" className="text-red-500 dark:text-red-400">
                {row.message}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Dismiss message for ${row.name}`}
                onClick={() => {
                  onDismiss(row.key);
                }}
              >
                <X aria-hidden="true" />
              </Button>
            </>
          ) : (
            <span className="flex items-center gap-2 text-muted">
              {STAGE[row.stage]}
              {row.stage === 'uploading' ? (
                <progress
                  value={row.progress}
                  max={1}
                  aria-label={`Uploading ${row.name}`}
                  className="h-2 w-28"
                />
              ) : null}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
