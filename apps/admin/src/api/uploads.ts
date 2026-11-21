import type { UploadKind } from '@portfolio/types';
import { MAX_CV_BYTES, MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@portfolio/types';
import { adminFetch } from './client';

/** An upload as the dashboard sees it (the private storage path is never included). */
export interface UploadItem {
  id: string;
  entryId: string | null;
  kind: UploadKind;
  status: 'pending' | 'ready';
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
  originalFilename: string | null;
  createdAt: string;
  previewUrl: string | null;
  thumbUrl: string | null;
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const mb = (bytes: number) => `${String(bytes / 1024 / 1024)} MB`;

/** Checks a file before anything is sent, with the same rules the server applies afterwards (it still checks the real file contents). */
export function validateFile(
  file: { type: string; size: number },
  kind: UploadKind,
): string | null {
  const isPdf = file.type === 'application/pdf';
  if (kind === 'cv_file') {
    if (!isPdf) return 'Your CV must be a PDF file.';
    if (file.size === 0) return 'The file is empty.';
    if (file.size > MAX_CV_BYTES) return `The file is larger than ${mb(MAX_CV_BYTES)}.`;
    return null;
  }
  if (isPdf && kind !== 'certificate_file')
    return 'PDF files can only be added as the original certificate file.';
  if (!isPdf && !IMAGE_TYPES.includes(file.type)) {
    return kind === 'certificate_file'
      ? 'Use a PDF, PNG, JPEG or WebP file.'
      : 'Use a PNG, JPEG or WebP image.';
  }
  if (file.size === 0) return 'The file is empty.';
  const limit = isPdf ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > limit) return `The file is larger than ${mb(limit)}.`;
  return null;
}

/** Sends the file straight to storage (files are too big for the API itself). XMLHttpRequest is used because it reports progress. */
export function putFile(
  url: string,
  file: Blob,
  onProgress: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('x-upsert', 'false');
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new Error(`The upload was refused (${String(request.status)}).`));
    };
    request.onerror = () => {
      reject(new Error('The upload could not reach the server. Check your connection.'));
    };
    const form = new FormData();
    form.append('cacheControl', '3600');
    form.append('', file);
    request.send(form);
  });
}

/** Replaceable in tests. */
export const uploadTransport = { put: putFile };

export type UploadStage = 'preparing' | 'uploading' | 'checking';

/**
 * The three steps (see docs/api.md): declare the file, send it to storage, ask the API to verify it and make the public copies.
 * If sending fails, the half-made record is removed again.
 */
export async function uploadFile({
  file,
  kind,
  entryId,
  replaceId,
  onStage,
  onProgress,
}: {
  file: File;
  kind: UploadKind;
  entryId: string;
  replaceId?: string;
  onStage?: (stage: UploadStage) => void;
  onProgress?: (fraction: number) => void;
}): Promise<UploadItem> {
  onStage?.('preparing');
  const created = await adminFetch<{ upload: UploadItem; signedUrl: string }>('/api/uploads', {
    method: 'POST',
    body: {
      kind,
      entryId,
      filename: file.name.slice(0, 200),
      mimeType: file.type,
      sizeBytes: file.size,
      ...(replaceId ? { replaceId } : {}),
    },
  });
  try {
    onStage?.('uploading');
    await uploadTransport.put(created.signedUrl, file, (fraction) => onProgress?.(fraction));
  } catch (error) {
    await adminFetch(`/api/uploads/${created.upload.id}`, { method: 'DELETE' }).catch(
      () => undefined,
    );
    throw error;
  }
  onStage?.('checking');
  return adminFetch<UploadItem>(`/api/uploads/${created.upload.id}/complete`, { method: 'POST' });
}

export async function listUploads(entryId: string, kind: UploadKind): Promise<UploadItem[]> {
  return (await adminFetch<{ items: UploadItem[] }>(`/api/uploads?entryId=${entryId}&kind=${kind}`))
    .items;
}

export async function deleteUpload(id: string): Promise<void> {
  await adminFetch<undefined>(`/api/uploads/${id}`, { method: 'DELETE' });
}

/** The private original, as a link that stops working after 60 seconds. */
export async function originalLink(id: string): Promise<string> {
  return (await adminFetch<{ url: string }>(`/api/uploads/${id}/original`)).url;
}
