import { z } from 'zod';

export const UPLOAD_KINDS = [
  'project_screenshot',
  'certificate_image',
  'certificate_file',
  'cv_file',
] as const;
export const uploadKindSchema = z.enum(UPLOAD_KINDS);
export type UploadKind = z.infer<typeof uploadKindSchema>;

export const UPLOAD_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;
export const uploadMimeSchema = z.enum(UPLOAD_MIME_TYPES);
export type UploadMime = z.infer<typeof uploadMimeSchema>;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 15 * 1024 * 1024;
/** The CV is a public file, so it is kept small (the public storage bucket allows 5 MB). */
export const MAX_CV_BYTES = 5 * 1024 * 1024;

export interface UploadRecord {
  id: string;
  entryId: string | null;
  kind: UploadKind;
  status: 'pending' | 'ready';
  /** Path of the PRIVATE original. Never exposed to visitors. */
  path: string;
  previewPath: string | null;
  thumbPath: string | null;
  mimeType: UploadMime;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
  originalFilename: string | null;
  replacesId: string | null;
  createdAt: string;
}

/** What visitors may see: public preview URLs only. */
export interface PublicMedia {
  id: string;
  previewUrl: string;
  thumbUrl: string;
  width: number | null;
  height: number | null;
}

export const createUploadSchema = z.object({
  kind: uploadKindSchema,
  entryId: z.uuid(),
  replaceId: z.uuid().optional(),
  filename: z.string().min(1).max(200),
  mimeType: uploadMimeSchema,
  sizeBytes: z.number().int().positive().max(MAX_PDF_BYTES),
});
