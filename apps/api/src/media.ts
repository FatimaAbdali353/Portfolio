import type { ContentEntry, ContentType, PublicMedia } from '@portfolio/types';
import type { StorageAdapter } from './storage';
import type { UploadStore } from './upload-store';

function ids(type: ContentType, data: Record<string, unknown> | null): string[] {
  if (!data) return [];
  if (type === 'project' && Array.isArray(data.screenshotIds)) {
    return data.screenshotIds.filter((v): v is string => typeof v === 'string');
  }
  if ((type === 'certificate' || type === 'site_setting') && typeof data.uploadId === 'string')
    return [data.uploadId];
  return [];
}

/**
 * Resolves the upload ids inside PUBLISHED content to public preview URLs, in the order the
 * owner arranged them. Only the optimized public copies are ever returned, never originals.
 */
export async function loadPublicMedia(
  uploads: UploadStore,
  storage: StorageAdapter,
  entries: ContentEntry[],
): Promise<Map<string, PublicMedia[]>> {
  const wanted = entries.flatMap((e) => ids(e.type, e.published));
  const found = new Map((await uploads.listReadyByIds([...new Set(wanted)])).map((u) => [u.id, u]));
  const result = new Map<string, PublicMedia[]>();
  for (const entry of entries) {
    const media: PublicMedia[] = [];
    for (const id of ids(entry.type, entry.published)) {
      const u = found.get(id);
      if (!u?.previewPath) continue;
      if (!u.thumbPath && u.kind !== 'cv_file') continue; // e.g. a certificate's PDF has no public copy
      media.push({
        id: u.id,
        previewUrl: storage.publicUrl(u.previewPath),
        thumbUrl: storage.publicUrl(u.thumbPath ?? u.previewPath),
        width: u.width,
        height: u.height,
      });
    }
    result.set(entry.id, media);
  }
  return result;
}
