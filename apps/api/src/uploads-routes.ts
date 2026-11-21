import type { NotificationKind, UploadKind, UploadMime, UploadRecord } from '@portfolio/types';
import {
  MAX_CV_BYTES,
  MAX_IMAGE_BYTES,
  MAX_PDF_BYTES,
  createUploadSchema,
  uploadKindSchema,
} from '@portfolio/types';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import { NotFoundError, fail } from './errors';
import { makePreviews, sniffMime } from './images';
import type { StorageAdapter } from './storage';
import type { ContentStore } from './store';
import type { UploadStore } from './upload-store';

const FOLDER: Record<UploadKind, string> = {
  project_screenshot: 'project',
  certificate_image: 'certificate',
  certificate_file: 'certificate',
  cv_file: 'cv',
};
const ENTRY_TYPE = {
  project_screenshot: 'project',
  certificate_image: 'certificate',
  certificate_file: 'certificate',
  cv_file: 'site_setting',
} as const;
const EXT: Record<UploadMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};
const MAX_WIDTH: Record<UploadKind, number> = {
  project_screenshot: 1600,
  certificate_image: 1200,
  certificate_file: 1200,
  cv_file: 0,
};
const idSchema = z.uuid();

const maxBytes = (kind: UploadKind, mime: UploadMime) =>
  kind === 'cv_file' ? MAX_CV_BYTES : mime === 'application/pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
/** PDFs only as a certificate's private file or the CV; the CV must be a PDF. */
const allowed = (kind: UploadKind, mime: UploadMime) =>
  kind === 'cv_file'
    ? mime === 'application/pdf'
    : mime !== 'application/pdf' || kind === 'certificate_file';

interface Deps {
  uploads: UploadStore;
  storage: StorageAdapter;
  store: ContentStore;
  notify: (kind: NotificationKind, title: string, body?: string) => Promise<void>;
}

export function uploadRoutes({ uploads, storage, store, notify }: Deps) {
  const routes = new Hono();

  /** Admin view: an explicit allow-list of fields, so the private storage path can never leak. */
  const present = (rec: UploadRecord) => ({
    id: rec.id,
    entryId: rec.entryId,
    kind: rec.kind,
    status: rec.status,
    mimeType: rec.mimeType,
    sizeBytes: rec.sizeBytes,
    width: rec.width,
    height: rec.height,
    sortOrder: rec.sortOrder,
    originalFilename: rec.originalFilename,
    createdAt: rec.createdAt,
    previewUrl: rec.previewPath ? storage.publicUrl(rec.previewPath) : null,
    thumbUrl: rec.thumbPath ? storage.publicUrl(rec.thumbPath) : null,
  });
  const removeFiles = async (rec: UploadRecord) => {
    await storage.remove('originals', [rec.path]);
    await storage.remove(
      'previews',
      [rec.previewPath, rec.thumbPath].filter((p): p is string => p !== null),
    );
  };
  const parseId = (c: Context) => idSchema.safeParse(c.req.param('id'));

  // Step 1: declare the file; get a one-time link for the browser to upload to private storage.
  routes.post('/', async (c) => {
    const parsed = createUploadSchema.safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success)
      return fail(
        c,
        400,
        'invalid_request',
        'Request body is invalid',
        z.flattenError(parsed.error),
      );
    const body = parsed.data;
    if (!allowed(body.kind, body.mimeType)) {
      return fail(
        c,
        422,
        'invalid_file',
        body.kind === 'cv_file'
          ? 'The CV must be a PDF'
          : 'PDFs are only allowed for certificate files',
      );
    }
    if (body.sizeBytes > maxBytes(body.kind, body.mimeType)) {
      return fail(
        c,
        422,
        'file_too_large',
        `File is larger than ${maxBytes(body.kind, body.mimeType) / 1024 / 1024} MB`,
      );
    }
    const entry = await store.get(body.entryId);
    if (!entry || entry.deletedAt) throw new NotFoundError();
    if (entry.type !== ENTRY_TYPE[body.kind]) {
      return fail(
        c,
        422,
        'invalid_request',
        `A ${body.kind} must belong to a ${ENTRY_TYPE[body.kind]}`,
      );
    }
    if (body.replaceId) {
      const old = await uploads.get(body.replaceId);
      if (old?.status !== 'ready' || old.entryId !== body.entryId || old.kind !== body.kind) {
        return fail(c, 422, 'invalid_request', 'Nothing to replace');
      }
    }

    const id = crypto.randomUUID();
    const path = `${FOLDER[body.kind]}/${body.entryId}/${id}.${EXT[body.mimeType]}`;
    const signed = await storage.createSignedUpload('originals', path);
    const rec = await uploads.createPending({
      id,
      entryId: body.entryId,
      kind: body.kind,
      path,
      mimeType: body.mimeType,
      sizeBytes: body.sizeBytes,
      originalFilename: body.filename,
      replacesId: body.replaceId ?? null,
    });
    return c.json({ upload: present(rec), signedUrl: signed.signedUrl, token: signed.token }, 201);
  });

  // Step 2 (after the browser uploaded): verify the real file, build public previews.
  routes.post('/:id/complete', async (c) => {
    const id = parseId(c);
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const rec = await uploads.get(id.data);
    if (!rec) throw new NotFoundError();
    if (rec.status !== 'pending')
      return fail(c, 409, 'conflict', 'This upload is already finished');

    const reject = async (code: string, message: string) => {
      await removeFiles(rec);
      await uploads.remove(rec.id);
      await notify(
        'system',
        'An upload was rejected',
        `${rec.originalFilename ?? 'file'}: ${message}`,
      );
      return fail(c, 422, code, message);
    };

    const bytes = await storage.download('originals', rec.path);
    if (!bytes) return fail(c, 409, 'file_not_uploaded', 'The file has not been uploaded yet');
    const real = sniffMime(bytes);
    if (!real || real !== rec.mimeType || !allowed(rec.kind, real)) {
      return reject(
        'invalid_file',
        'The file is not the type it claims to be (PNG, JPEG, WebP or PDF only)',
      );
    }
    if (bytes.length > maxBytes(rec.kind, real))
      return reject('file_too_large', 'File is too large');

    let previewPath: string | null = null;
    let thumbPath: string | null = null;
    let width: number | null = null;
    let height: number | null = null;
    if (rec.kind === 'cv_file') {
      // The CV is meant for visitors: a public copy (its own unique name, so a new CV never shows an old cached one).
      previewPath = `cv/${rec.entryId ?? 'none'}/${rec.id}.pdf`;
      await storage.put('previews', previewPath, bytes, 'application/pdf');
    } else if (real !== 'application/pdf') {
      let made;
      try {
        made = await makePreviews(bytes, MAX_WIDTH[rec.kind]);
      } catch {
        return reject('invalid_file', 'The image is damaged or too large to process');
      }
      const base = `${FOLDER[rec.kind]}/${rec.entryId ?? 'none'}/${rec.id}`;
      previewPath = `${base}/preview.webp`;
      thumbPath = `${base}/thumb.webp`;
      await storage.put('previews', previewPath, made.preview, 'image/webp');
      await storage.put('previews', thumbPath, made.thumb, 'image/webp');
      ({ width, height } = made);
    }

    const old = rec.replacesId ? await uploads.get(rec.replacesId) : null;
    const sortOrder = old ? old.sortOrder : await uploads.nextSortOrder(rec.entryId, rec.kind);
    const ready = await uploads.markReady(rec.id, {
      previewPath,
      thumbPath,
      width,
      height,
      sizeBytes: bytes.length,
      sortOrder,
    });
    if (old) {
      await removeFiles(old);
      await uploads.remove(old.id);
    }
    return c.json(present(ready));
  });

  routes.get('/', async (c) => {
    const entryId = c.req.query('entryId');
    const kind = c.req.query('kind');
    if (entryId !== undefined && !idSchema.safeParse(entryId).success)
      return fail(c, 400, 'invalid_request', 'Invalid entryId');
    const parsedKind = kind === undefined ? undefined : uploadKindSchema.safeParse(kind);
    if (parsedKind && !parsedKind.success) return fail(c, 400, 'invalid_request', 'Unknown kind');
    const list = await uploads.list({
      ...(entryId === undefined ? {} : { entryId }),
      ...(parsedKind?.success ? { kind: parsedKind.data } : {}),
    });
    return c.json({ items: list.map(present) });
  });

  // Admin-only way to view the private original: a link that expires in 60 seconds.
  routes.get('/:id/original', async (c) => {
    const id = parseId(c);
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const rec = await uploads.get(id.data);
    if (rec?.status !== 'ready') throw new NotFoundError();
    return c.json({
      url: await storage.createSignedDownload('originals', rec.path, 60),
      expiresIn: 60,
    });
  });

  routes.post('/reorder', async (c) => {
    const parsed = z
      .object({ ids: z.array(z.uuid()).min(1).max(100) })
      .safeParse(await c.req.json().catch(() => undefined));
    if (!parsed.success)
      return fail(
        c,
        400,
        'invalid_request',
        'Request body is invalid',
        z.flattenError(parsed.error),
      );
    await uploads.reorder(parsed.data.ids);
    return c.json({ ok: true });
  });

  routes.delete('/:id', async (c) => {
    const id = parseId(c);
    if (!id.success) return fail(c, 400, 'invalid_request', 'Invalid id');
    const rec = await uploads.get(id.data);
    if (!rec) throw new NotFoundError();
    await removeFiles(rec);
    await uploads.remove(rec.id);
    return c.body(null, 204);
  });

  return routes;
}
