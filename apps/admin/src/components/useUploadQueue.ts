import type { UploadKind } from '@portfolio/types';
import { useCallback, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import type { UploadItem, UploadStage } from '../api/uploads';
import { uploadFile, validateFile } from '../api/uploads';
import { useRefreshUploads } from '../api/hooks';

export interface QueueRow {
  key: number;
  name: string;
  status: 'working' | 'error';
  stage: UploadStage;
  progress: number;
  message?: string;
}

/**
 * Uploads files one after another and keeps a visible row for each until it finishes or fails.
 * Files that break the rules are refused with a message before anything is sent.
 */
export function useUploadQueue(kind: UploadKind, entryId: string | null) {
  const [rows, setRows] = useState<QueueRow[]>([]);
  const refresh = useRefreshUploads();
  const counter = useRef(0);
  const chain = useRef<Promise<void>>(Promise.resolve());

  const patch = useCallback((key: number, change: Partial<QueueRow>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }, []);

  const add = useCallback(
    (
      files: File[],
      onDone: (upload: UploadItem, replaceId: string | undefined) => void,
      replaceId?: string,
    ) => {
      if (entryId === null) return;
      for (const file of files) {
        const key = (counter.current += 1);
        const problem = validateFile(file, kind);
        setRows((current) => [
          ...current,
          {
            key,
            name: file.name,
            status: problem ? 'error' : 'working',
            stage: 'preparing',
            progress: 0,
            ...(problem ? { message: problem } : {}),
          },
        ]);
        if (problem) continue;
        chain.current = chain.current.then(async () => {
          try {
            const upload = await uploadFile({
              file,
              kind,
              entryId,
              ...(replaceId ? { replaceId } : {}),
              onStage: (stage) => {
                patch(key, { stage });
              },
              onProgress: (progress) => {
                patch(key, { progress });
              },
            });
            onDone(upload, replaceId);
            await refresh();
            setRows((current) => current.filter((row) => row.key !== key));
          } catch (error) {
            patch(key, {
              status: 'error',
              message:
                error instanceof ApiError || error instanceof Error
                  ? error.message
                  : 'The upload failed.',
            });
          }
        });
      }
    },
    [entryId, kind, patch, refresh],
  );

  const dismiss = useCallback((key: number) => {
    setRows((current) => current.filter((row) => row.key !== key));
  }, []);

  return { rows, add, dismiss };
}
