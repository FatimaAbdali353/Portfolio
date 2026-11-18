import { Button } from '@portfolio/ui';
import { ExternalLink, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDeleteUpload, useUploads } from '../api/hooks';
import { ConfirmDialog } from './ConfirmDialog';
import { FileDrop } from './FileDrop';
import { openOriginal } from './ScreenshotsField';
import { UploadQueueList } from './UploadQueueList';
import { useUploadQueue } from './useUploadQueue';

const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp';
const kb = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${String(Math.max(1, Math.round(bytes / 1024)))} KB`;

/**
 * A certificate's files: the picture visitors see in the preview (saved with the certificate), and an optional private original
 * (for example the PDF) that visitors never get.
 */
export function CertificateFiles({
  entryId,
  uploadId,
  setUploadId,
}: {
  entryId: string | null;
  uploadId: string | undefined;
  setUploadId: (id: string | undefined) => void;
}) {
  const images = useUploads(entryId, 'certificate_image');
  const files = useUploads(entryId, 'certificate_file');
  const imageQueue = useUploadQueue('certificate_image', entryId);
  const fileQueue = useUploadQueue('certificate_file', entryId);
  const remove = useDeleteUpload();
  const [doomed, setDoomed] = useState<{ id: string; kind: 'image' | 'file' } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const current = images.data?.find((upload) => upload.id === uploadId);

  async function confirmRemove() {
    const target = doomed;
    setDoomed(null);
    if (!target) return;
    setProblem(null);
    try {
      await remove.mutateAsync(target.id);
      if (target.kind === 'image') setUploadId(undefined);
    } catch {
      setProblem('Could not delete the file. Please try again.');
    }
  }

  return (
    <fieldset className="space-y-6">
      <legend className="mb-1 text-sm font-medium">Certificate files</legend>
      {entryId === null ? (
        <p className="rounded-2xl border border-border p-4 text-sm text-muted">
          Save the draft first. Then you can add the certificate image.
        </p>
      ) : (
        <>
          <div className="space-y-3">
            <h3 className="text-sm font-medium">Picture for visitors</h3>
            <p className="text-sm text-muted">
              Shown in the preview on the Certificates page. Saved with “Save draft”.
            </p>
            {current?.thumbUrl ? (
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-border p-3">
                <img
                  src={current.thumbUrl}
                  alt="Certificate preview"
                  width={current.width ?? undefined}
                  height={current.height ?? undefined}
                  className="h-28 w-auto rounded-lg bg-surface object-contain"
                />
                <div className="flex items-center gap-1">
                  <label
                    className="fx-lit inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-2"
                    title="Replace the certificate image"
                  >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    <span className="sr-only">Replace the certificate image</span>
                    <input
                      type="file"
                      accept={IMAGE_ACCEPT}
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (file)
                          imageQueue.add(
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
                    aria-label="Open the original certificate image"
                    onClick={() => {
                      void openOriginal(current.id).catch(() => {
                        setProblem('Could not open the original.');
                      });
                    }}
                  >
                    <ExternalLink aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remove the certificate image"
                    onClick={() => {
                      setDoomed({ id: current.id, kind: 'image' });
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : (
              <FileDrop
                label="Choose certificate image"
                hint="PNG, JPEG or WebP, up to 10 MB."
                accept={IMAGE_ACCEPT}
                onFiles={(list) => {
                  imageQueue.add(list, (done) => {
                    setUploadId(done.id);
                  });
                }}
              />
            )}
            <UploadQueueList rows={imageQueue.rows} onDismiss={imageQueue.dismiss} />
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-medium">Original file (private)</h3>
            <p className="text-sm text-muted">
              For your records, for example the PDF. Visitors never see or download it.
            </p>
            {files.data && files.data.length > 0 ? (
              <ul className="space-y-2">
                {files.data.map((file) => (
                  <li
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-4 py-2 text-sm"
                  >
                    <span>
                      {file.originalFilename ?? 'File'}{' '}
                      <span className="text-muted">· {kb(file.sizeBytes)}</span>
                    </span>
                    <span className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Open ${file.originalFilename ?? 'file'}`}
                        onClick={() => {
                          void openOriginal(file.id).catch(() => {
                            setProblem('Could not open the file.');
                          });
                        }}
                      >
                        Open
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${file.originalFilename ?? 'file'}`}
                        onClick={() => {
                          setDoomed({ id: file.id, kind: 'file' });
                        }}
                      >
                        Delete
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <FileDrop
              label="Add original file"
              hint="PDF, PNG, JPEG or WebP. PDFs up to 15 MB."
              accept={`${IMAGE_ACCEPT},application/pdf`}
              onFiles={(list) => {
                fileQueue.add(list, () => undefined);
              }}
            />
            <UploadQueueList rows={fileQueue.rows} onDismiss={fileQueue.dismiss} />
          </div>
          {problem ? (
            <p role="alert" className="text-sm text-red-500 dark:text-red-400">
              {problem}
            </p>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={doomed !== null}
        title="Delete this file?"
        description={
          doomed?.kind === 'image'
            ? 'The image is permanently deleted. If the certificate is already published, the picture disappears from the website right away.'
            : 'The file is permanently deleted.'
        }
        confirmLabel="Delete file"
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
