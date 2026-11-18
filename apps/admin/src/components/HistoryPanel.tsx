import type { ContentVersion } from '@portfolio/types';
import { Button } from '@portfolio/ui';
import { useState } from 'react';
import { ApiError } from '../api/client';
import type { AdminEntry } from '../api/client';
import { useHistory, useRestoreVersion } from '../api/hooks';
import { changedFields } from '../content/history';
import { ConfirmDialog } from './ConfirmDialog';

const ACTION: Record<ContentVersion['action'], string> = {
  create: 'Created',
  update: 'Saved as draft',
  publish: 'Published',
  trash: 'Moved to Trash',
  untrash: 'Restored from Trash',
  restore: 'Brought back an older version',
};
const SOURCE: Record<ContentVersion['source'], string> = {
  dashboard: 'dashboard',
  mcp: 'AI assistant',
  restore: 'restore',
  system: 'system',
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Every saved version of an item. "Restore" brings one back as a NEW DRAFT: your published page and your newest
 * draft are never overwritten, and nothing changes on the website until you publish.
 */
export function HistoryPanel({
  entryId,
  onRestored,
}: {
  entryId: string | null;
  onRestored: (entry: AdminEntry, version: number) => void;
}) {
  const history = useHistory(entryId);
  const restore = useRestoreVersion();
  const [target, setTarget] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (entryId === null) return null;
  const versions = [...(history.data ?? [])].sort((a, b) => b.version - a.version);
  const byVersion = new Map(versions.map((v) => [v.version, v]));

  async function confirm() {
    const version = target;
    setTarget(null);
    if (version === null || entryId === null) return;
    setProblem(null);
    try {
      onRestored(await restore.mutateAsync({ id: entryId, version }), version);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : 'Could not restore that version.');
    }
  }

  return (
    <details className="rounded-2xl border border-border p-4">
      <summary className="cursor-pointer font-display text-lg font-semibold">History</summary>
      <div className="mt-4 space-y-3">
        {history.isPending ? <p role="status">Loading…</p> : null}
        {history.isError ? <p role="alert">Could not load the history.</p> : null}
        {problem ? (
          <p role="alert" className="text-red-500 dark:text-red-400">
            {problem}
          </p>
        ) : null}
        <ol className="space-y-2">
          {versions.map((entry) => {
            const changed = changedFields(
              byVersion.get(entry.version - 1)?.data ?? null,
              entry.data,
            );
            const canRestore = entry.data !== null && entry.action !== 'trash';
            return (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-sm"
              >
                <span>
                  <span className="font-medium">Version {entry.version}</span> ·{' '}
                  {ACTION[entry.action]}
                  <span className="text-muted">
                    {' '}
                    · {SOURCE[entry.source]} · {when(entry.createdAt)}
                  </span>
                  {changed.length > 0 && entry.version > 1 ? (
                    <span className="block text-muted">Changed: {changed.join(', ')}</span>
                  ) : null}
                </span>
                {canRestore ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={restore.isPending}
                    aria-label={`Restore version ${String(entry.version)}`}
                    onClick={() => {
                      setTarget(entry.version);
                    }}
                  >
                    Restore
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <ConfirmDialog
        open={target !== null}
        title={`Restore version ${String(target ?? '')}?`}
        description="It becomes your new draft, replacing any unpublished changes you have now. The website does not change until you publish."
        confirmLabel="Restore as draft"
        busy={restore.isPending}
        onConfirm={() => {
          void confirm();
        }}
        onCancel={() => {
          setTarget(null);
        }}
      />
    </details>
  );
}
