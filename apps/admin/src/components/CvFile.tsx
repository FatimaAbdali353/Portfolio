import { Button } from '@portfolio/ui';
import { ExternalLink, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDeleteUpload, useUploads } from '../api/hooks';
import { ConfirmDialog } from './ConfirmDialog';
import { FileDrop } from './FileDrop';
import { openOriginal } from './ScreenshotsField';
import { UploadQueueList } from './UploadQueueList';
import { useUploadQueue } from './useUploadQueue';

const kb = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${String(Math.max(1, Math.round(bytes / 1024)))} KB`;

/** The downloadable CV: one PDF. Choosing a file replaces the old one; it goes live with “Publish”. */
export function CvFile({
  entryId,
  uploadId,
  setUploadId,
}: {
  entryId: string | null;
  uploadId: string | undefined;
  setUploadId: (id: string | undefined) => void;
}) {
  const files = useUploads(entryId, 'cv_file');
  const queue = useUploadQueue('cv_file', entryId);
  const remove = useDeleteUpload();
  const [askRemove, setAskRemove] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const current = files.data?.find((upload) => upload.id === uploadId);

  async function confirmRemove() {
    setAskRemove(false);
    if (!current) return;
    setProblem(null);
    try {
      await remove.mutateAsync(current.id);
      setUploadId(undefined);
    } catch {
      setProblem('Could not delete the file. Please try again.');
    }
  }

  return (
    <fieldset className="space-y-4">
      <legend className="mb-1 text-sm font-medium">Your CV (PDF)</legend>
      {entryId === null ? (
        <p className="rounded-2xl border border-border p-4 text-sm text-muted">
          Press “Save draft” first. Then you can choose your CV file.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted">
            This is the file visitors get from the Download CV buttons. After choosing a file, press
            “Save draft” and then “Publish”. Until you publish a CV here, the website uses the
            built-in one.
          </p>
          {current ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-4 text-sm">
              <span>
                {current.originalFilename ?? 'CV.pdf'}{' '}
                <span className="text-muted">· {kb(current.sizeBytes)}</span>
              </span>
              <div className="flex items-center gap-1">
                <label
                  className="fx-lit inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-2"
                  title="Replace the CV"
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  <span className="sr-only">Replace the CV</span>
                  <input
                    type="file"
                    accept="application/pdf"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      if (file)
                        queue.add(
                          [file],
                          (done) => {
                            setUploadId(done.id);
                          },
                          current.id,
                        );
                    }}
                  />
                </label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open the CV"
                  onClick={() => {
                    void openOriginal(current.id).catch(() => {
                      setProblem('Could not open the CV.');
                    });
                  }}
                >
                  <ExternalLink aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Remove the CV"
                  onClick={() => {
                    setAskRemove(true);
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : (
            <FileDrop
              label="Choose your CV"
              hint="A PDF, up to 5 MB."
              accept="application/pdf"
              onFiles={(list) => {
                queue.add(list, (done) => {
                  setUploadId(done.id);
                });
              }}
            />
          )}
          <UploadQueueList rows={queue.rows} onDismiss={queue.dismiss} />
          {problem ? (
            <p role="alert" className="text-sm text-red-500 dark:text-red-400">
              {problem}
            </p>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={askRemove}
        title="Delete your CV?"
        description="The file is permanently deleted. Visitors get the built-in CV instead until you upload and publish a new one."
        confirmLabel="Delete CV"
        busy={remove.isPending}
        onConfirm={() => {
          void confirmRemove();
        }}
        onCancel={() => {
          setAskRemove(false);
        }}
      />
    </fieldset>
  );
}
