import type { ContentEntry, ContentType, ContentVersion } from '@portfolio/types';
import { CHANGE_ACTIONS, CHANGE_SOURCES, contentTypeSchema } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { ConflictError, NotFoundError } from './errors';
import type { ChangeSource, ContentStore } from './store';

const jsonObject = z.record(z.string(), z.unknown());
const entryRow = z.object({
  id: z.string(),
  type: contentTypeSchema,
  draft: jsonObject.nullable(),
  published: jsonObject.nullable(),
  sort_order: z.number(),
  published_at: z.string().nullable(),
  deleted_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
const versionRow = z.object({
  id: z.string(),
  entry_id: z.string(),
  version: z.number(),
  action: z.enum(CHANGE_ACTIONS),
  source: z.enum(CHANGE_SOURCES),
  data: jsonObject.nullable(),
  note: z.string().nullable(),
  created_at: z.string(),
});

const toEntry = (row: unknown): ContentEntry => {
  const r = entryRow.parse(row);
  return {
    id: r.id,
    type: r.type,
    draft: r.draft,
    published: r.published,
    sortOrder: r.sort_order,
    publishedAt: r.published_at,
    deletedAt: r.deleted_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};
const toVersion = (row: unknown): ContentVersion => {
  const r = versionRow.parse(row);
  return {
    id: r.id,
    entryId: r.entry_id,
    version: r.version,
    action: r.action,
    source: r.source,
    data: r.data,
    note: r.note,
    createdAt: r.created_at,
  };
};

interface DbError {
  code?: string;
  message: string;
}
function check(error: DbError | null): void {
  if (!error) return;
  if (error.code === 'P0002') throw new NotFoundError(error.message);
  throw new Error(`Database error: ${error.message}`);
}

/** Uses the service-role key, so it must only ever run on the server. */
export function createSupabaseStore(url: string, serviceRoleKey: string): ContentStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const rpc = async (fn: string, args: Record<string, unknown>): Promise<ContentEntry> => {
    const result: { data: unknown; error: DbError | null } = await db.rpc(fn, args);
    check(result.error);
    return toEntry(result.data);
  };
  const rows = async (query: PromiseLike<{ data: unknown; error: DbError | null }>) => {
    const { data, error } = await query;
    check(error);
    return z.array(z.unknown()).parse(data ?? []);
  };

  return {
    async listPublished(type) {
      const data = await rows(
        db
          .from('content_entries')
          .select('*')
          .eq('type', type)
          .is('deleted_at', null)
          .not('published', 'is', null)
          .order('sort_order')
          .order('created_at'),
      );
      return data.map(toEntry);
    },
    async list(type) {
      let query = db.from('content_entries').select('*').is('deleted_at', null);
      if (type) query = query.eq('type', type);
      return (await rows(query.order('sort_order').order('created_at'))).map(toEntry);
    },
    async get(id) {
      const { data, error }: { data: unknown; error: DbError | null } = await db
        .from('content_entries')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      check(error);
      return data ? toEntry(data) : null;
    },
    saveDraft: (id, type: ContentType, data, source: ChangeSource) =>
      rpc('save_draft', { p_entry_id: id, p_type: type, p_data: data, p_source: source }),
    publish: (id, source) => rpc('publish_entry', { p_entry_id: id, p_source: source }),
    restoreVersion: (id, version) => rpc('restore_version', { p_entry_id: id, p_version: version }),
    setTrashed: (id, trashed, source) =>
      rpc('set_entry_trashed', { p_entry_id: id, p_trashed: trashed, p_source: source }),
    async reorder(ids) {
      await Promise.all(
        ids.map(async (id, index) => {
          const { error } = await db
            .from('content_entries')
            .update({ sort_order: index })
            .eq('id', id)
            .is('deleted_at', null);
          check(error);
        }),
      );
    },
    async listTrash() {
      const data = await rows(
        db
          .from('content_entries')
          .select('*')
          .not('deleted_at', 'is', null)
          .order('deleted_at', { ascending: false }),
      );
      return data.map(toEntry);
    },
    async deletePermanently(id) {
      const { data, error } = await db
        .from('content_entries')
        .delete()
        .eq('id', id)
        .not('deleted_at', 'is', null)
        .select('id');
      check(error);
      if (!data?.length) throw new ConflictError('Only items in Trash can be permanently deleted');
    },
    async history(id) {
      const data = await rows(
        db
          .from('content_versions')
          .select('*')
          .eq('entry_id', id)
          .order('version', { ascending: false }),
      );
      return data.map(toVersion);
    },
    async recentActivity(limit) {
      const data = await rows(
        db
          .from('content_versions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(limit),
      );
      return data.map(toVersion);
    },
  };
}
