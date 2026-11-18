import { Button } from '@portfolio/ui';
import { ArrowLeft, ArrowRight, ExternalLink, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDeleteUpload, useUploads } from '../api/hooks';
import { originalLink } from '../api/uploads';
import { ConfirmDialog } from './ConfirmDialog';
import { FileDrop } from './FileDrop';
import { UploadQueueList } from './UploadQueueList';
import { useUploadQueue } from './useUploadQueue';

/** Opens the private original in a new tab through a link that stops working after a minute. */
export async function openOriginal(id: string): Promise<void> {
  const url = await originalLink(id);
  window.open(url, '_blank', 'noopener,noreferrer');
}

const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';

/**
 * A project's screenshots: add several at once, put them in order (visitors see this order), replace or remove one.
 * The list of ids is part of the project's draft, so the order is saved with "Save draft".
 */
export function ScreenshotsField({
  entryId,
  ids,
  setIds,
}: {
  entryId: string | null;
  ids: readonly string[];
  setIds: (update: (ids: string[]) => string[]) => void;
}) {
  const uploads = useUploads(entryId, 'project_screenshot');
  const queue = useUploadQueue('project_screenshot', entryId);
  const remove = useDeleteUpload();
  const [doomed, setDoomed] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const byId = new Map((uploads.data ?? []).map((upload) => [upload.id, upload]));

  const move = (from: number, to: number) => {
    setIds((current) => {
      const next = [...current];
      const [item] = next.splice(from, 1);
      if (item !== undefined) next.splice(to, 0, item);
      return next;
    });
  };

  async function confirmRemove() {
    const id = doomed;
    setDoomed(null);
    if (!id) return;
    setProblem(null);
    try {
      if (byId.has(id)) await remove.mutateAsync(id);
      setIds((current) => current.filter((item) => item !== id));
    } catch {
      setProblem('Could not delete the screenshot. Please try again.');
    }
  }

  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-sm font-medium">Screenshots</legend>
      <p className="text-sm text-muted">
        Visitors see them in this order. The order and the list are saved with “Save draft”.
      </p>

      {entryId === null ? (
        <p className="rounded-2xl border border-border p-4 text-sm text-muted">
          Save the draft first. Then you can add screenshots.
        </p>
      ) : (
        <>
          {ids.length > 0 ? (
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {ids.map((id, index) => {
                const upload = byId.get(id);
                const n = String(index + 1);
                return (
                  <li key={id} className="space-y-2 rounded-2xl border border-border p-3">
                    {upload?.thumbUrl ? (
                      <img
                        src={upload.thumbUrl}
                        alt={`Screenshot ${n}`}
                        width={upload.width ?? undefined}
                        height={upload.height ?? undefined}
                        className="aspect-video w-full rounded-lg bg-surface object-contain"
                      />
                    ) : (
                      <p className="grid aspect-video place-items-center rounded-lg bg-surface text-sm text-muted">
                        {uploads.isPending ? 'Loading…' : 'This file is missing'}
                      </p>
                    )}
                    <p className="text-sm text-muted">
                      {n}. {upload?.originalFilename ?? 'Unknown file'}
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move screenshot ${n} earlier`}
                        disabled={index === 0}
                        onClick={() => {
                          move(index, index - 1);
                        }}
                      >
                        <ArrowLeft aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move screenshot ${n} later`}
                        disabled={index === ids.length - 1}
                        onClick={() => {
                          move(index, index + 1);
                        }}
                      >
                        <ArrowRight aria-hidden="true" />
                      </Button>
                      {upload ? (
                        <>
                          <label
                            className="fx-lit inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-2"
                            title={`Replace screenshot ${n}`}
                          >
                            <RefreshCw aria-hidden="true" className="size-4" />
                            <span className="sr-only">Replace screenshot {n}</span>
                            <input
                              type="file"
                              accept={IMAGE_ACCEPT}
                              className="sr-only"
                              onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file)
                                  queue.add(
                                    [file],
                                    (done, replaced) => {
                                      setIds((current) =>
                                        current.map((item) => (item === replaced ? done.id : item)),
                                      );
                                    },
                                    id,
                                  );
                              }}
                            />
                          </label>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Open original of screenshot ${n}`}
                            onClick={() => {
                              void openOriginal(id).catch(() => {
                                setProblem('Could not open the original.');
                              });
                            }}
                          >
                            <ExternalLink aria-hidden="true" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove screenshot ${n}`}
                        onClick={() => {
                          setDoomed(id);
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-muted">No screenshots yet.</p>
          )}

          <FileDrop
            label="Add screenshots"
            hint="PNG, JPEG or WebP, up to 10 MB each. You can choose or drop several at once."
            accept={IMAGE_ACCEPT}
            multiple
            onFiles={(files) => {
              queue.add(files, (done) => {
                setIds((current) => [...current, done.id]);
              });
            }}
          />
          <UploadQueueList rows={queue.rows} onDismiss={queue.dismiss} />
          {problem ? (
            <p role="alert" className="text-sm text-red-500 dark:text-red-400">
              {problem}
            </p>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={doomed !== null}
        title="Remove this screenshot?"
        description="The image file is permanently deleted. If the project is already published, it disappears from the website right away."
        confirmLabel="Delete screenshot"
        busy={remove.isPending}
        onConfirm={() => {
          void confirmRemove();
        }}
        onCancel={() => {
          setDoomed(null);
        }}
      />
    </fieldset>
  );
}
