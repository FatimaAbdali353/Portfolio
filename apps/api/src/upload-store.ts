import type { UploadKind, UploadMime, UploadRecord } from '@portfolio/types';
import { UPLOAD_KINDS, UPLOAD_MIME_TYPES } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { NotFoundError } from './errors';

export interface NewPending {
  id: string;
  entryId: string | null;
  kind: UploadKind;
  path: string;
  mimeType: UploadMime;
  sizeBytes: number;
  originalFilename: string;
  replacesId: string | null;
}
export interface ReadyFields {
  previewPath: string | null;
  thumbPath: string | null;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  sortOrder: number;
}

export interface UploadStore {
  createPending(input: NewPending): Promise<UploadRecord>;
  get(id: string): Promise<UploadRecord | null>;
  /** Ready uploads only, ordered by sort order. */
  list(filter: { entryId?: string; kind?: UploadKind }): Promise<UploadRecord[]>;
  listReadyByIds(ids: string[]): Promise<UploadRecord[]>;
  markReady(id: string, fields: ReadyFields): Promise<UploadRecord>;
  remove(id: string): Promise<void>;
  reorder(ids: string[]): Promise<void>;
  nextSortOrder(entryId: string | null, kind: UploadKind): Promise<number>;
  /** Uploads declared but never finished, created before `before`. */
  listStalePending(before: Date): Promise<UploadRecord[]>;
}

const row = z.object({
  id: z.string(),
  entry_id: z.string().nullable(),
  kind: z.enum(UPLOAD_KINDS),
  status: z.enum(['pending', 'ready']),
  path: z.string(),
  preview_path: z.string().nullable(),
  thumb_path: z.string().nullable(),
  mime_type: z.enum(UPLOAD_MIME_TYPES),
  size_bytes: z.number(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  sort_order: z.number(),
  original_filename: z.string().nullable(),
  replaces_id: z.string().nullable(),
  created_at: z.string(),
});
const toRecord = (value: unknown): UploadRecord => {
  const r = row.parse(value);
  return {
    id: r.id,
    entryId: r.entry_id,
    kind: r.kind,
    status: r.status,
    path: r.path,
    previewPath: r.preview_path,
    thumbPath: r.thumb_path,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    width: r.width,
    height: r.height,
    sortOrder: r.sort_order,
    originalFilename: r.original_filename,
    replacesId: r.replaces_id,
    createdAt: r.created_at,
  };
};

interface Result {
  data: unknown;
  error: { message: string } | null;
}
const unwrap = (result: Result): unknown => {
  if (result.error) throw new Error(`Database error: ${result.error.message}`);
  return result.data;
};

export function createSupabaseUploadStore(url: string, serviceRoleKey: string): UploadStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const many = (value: unknown) =>
    z
      .array(z.unknown())
      .parse(value ?? [])
      .map(toRecord);

  return {
    async createPending(input) {
      const result: Result = await db
        .from('uploads')
        .insert({
          id: input.id,
          entry_id: input.entryId,
          kind: input.kind,
          bucket: 'originals',
          path: input.path,
          mime_type: input.mimeType,
          size_bytes: input.sizeBytes,
          status: 'pending',
          original_filename: input.originalFilename,
          replaces_id: input.replacesId,
        })
        .select('*')
        .single();
      return toRecord(unwrap(result));
    },
    async get(id) {
      const result: Result = await db.from('uploads').select('*').eq('id', id).maybeSingle();
      const data = unwrap(result);
      return data ? toRecord(data) : null;
    },
    async list({ entryId, kind }) {
      let query = db.from('uploads').select('*').eq('status', 'ready');
      if (entryId) query = query.eq('entry_id', entryId);
      if (kind) query = query.eq('kind', kind);
      const result: Result = await query.order('sort_order').order('created_at');
      return many(unwrap(result));
    },
    async listReadyByIds(ids) {
      if (ids.length === 0) return [];
      const result: Result = await db
        .from('uploads')
        .select('*')
        .eq('status', 'ready')
        .in('id', ids);
      return many(unwrap(result));
    },
    async markReady(id, f) {
      const result: Result = await db
        .from('uploads')
        .update({
          status: 'ready',
          preview_path: f.previewPath,
          thumb_path: f.thumbPath,
          width: f.width,
          height: f.height,
          size_bytes: f.sizeBytes,
          sort_order: f.sortOrder,
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select('*')
        .maybeSingle();
      const data = unwrap(result);
      if (!data) throw new NotFoundError('Pending upload not found');
      return toRecord(data);
    },
    async remove(id) {
      unwrap(await db.from('uploads').delete().eq('id', id));
    },
    async reorder(ids) {
      await Promise.all(
        ids.map(async (id, index) => {
          unwrap(
            await db
              .from('uploads')
              .update({ sort_order: index })
              .eq('id', id)
              .eq('status', 'ready'),
          );
        }),
      );
    },
    async listStalePending(before) {
      const result: Result = await db
        .from('uploads')
        .select('*')
        .eq('status', 'pending')
        .lt('created_at', before.toISOString());
      return many(unwrap(result));
    },
    async nextSortOrder(entryId, kind) {
      let query = db.from('uploads').select('sort_order').eq('kind', kind).eq('status', 'ready');
      query = entryId ? query.eq('entry_id', entryId) : query.is('entry_id', null);
      const result: Result = await query.order('sort_order', { ascending: false }).limit(1);
      const first = z.array(z.object({ sort_order: z.number() })).parse(unwrap(result) ?? [])[0];
      return first ? first.sort_order + 1 : 0;
    },
  };
}

export function createMemoryUploadStore(now: () => Date = () => new Date()): UploadStore {
  const rows = new Map<string, UploadRecord>();
  let counter = 0;
  const stamp = () => new Date(now().getTime() + ++counter).toISOString();
  const need = (id: string) => {
    const found = rows.get(id);
    if (!found) throw new NotFoundError();
    return found;
  };
  const ready = () => [...rows.values()].filter((r) => r.status === 'ready');
  return {
    createPending(input) {
      const rec: UploadRecord = {
        id: input.id,
        entryId: input.entryId,
        kind: input.kind,
        status: 'pending',
        path: input.path,
        previewPath: null,
        thumbPath: null,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        width: null,
        height: null,
        sortOrder: 0,
        originalFilename: input.originalFilename,
        replacesId: input.replacesId,
        createdAt: stamp(),
      };
      rows.set(rec.id, rec);
      return Promise.resolve(rec);
    },
    get: (id) => Promise.resolve(rows.get(id) ?? null),
    list: ({ entryId, kind }) =>
      Promise.resolve(
        ready()
          .filter((r) => (!entryId || r.entryId === entryId) && (!kind || r.kind === kind))
          .sort((a, b) => a.sortOrder - b.sortOrder),
      ),
    listReadyByIds: (ids) => Promise.resolve(ready().filter((r) => ids.includes(r.id))),
    markReady(id, f) {
      const rec = need(id);
      if (rec.status !== 'pending') throw new NotFoundError();
      Object.assign(rec, f, { status: 'ready' as const });
      return Promise.resolve(rec);
    },
    remove(id) {
      rows.delete(id);
      return Promise.resolve();
    },
    reorder(ids) {
      ids.forEach((id, index) => {
        const rec = rows.get(id);
        if (rec?.status === 'ready') rec.sortOrder = index;
      });
      return Promise.resolve();
    },
    listStalePending: (before) =>
      Promise.resolve(
        [...rows.values()].filter((r) => r.status === 'pending' && new Date(r.createdAt) < before),
      ),
    nextSortOrder: (entryId, kind) =>
      Promise.resolve(
        Math.max(
          -1,
          ...ready()
            .filter((r) => r.kind === kind && r.entryId === entryId)
            .map((r) => r.sortOrder),
        ) + 1,
      ),
  };
}
