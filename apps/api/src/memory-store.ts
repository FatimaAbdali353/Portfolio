import type { ContentEntry, ContentType, ContentVersion } from '@portfolio/types';
import { ConflictError, NotFoundError } from './errors';
import type { ChangeSource, ContentStore } from './store';

/** Mirrors the SQL functions' behaviour so API tests can run without a database. */
export function createMemoryStore(): ContentStore {
  const entries = new Map<string, ContentEntry>();
  const versions: ContentVersion[] = [];
  let counter = 0;
  const uuid = () => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
  const now = () => new Date(Date.UTC(2026, 0, 1, 0, 0, counter)).toISOString();

  const need = (id: string, opts: { trashed?: boolean } = {}): ContentEntry => {
    const entry = entries.get(id);
    if (!entry || (entry.deletedAt !== null) !== (opts.trashed ?? false)) throw new NotFoundError();
    return entry;
  };
  const log = (
    entry: ContentEntry,
    action: ContentVersion['action'],
    source: ChangeSource | 'restore',
    data: ContentVersion['data'],
    note: string | null = null,
  ) => {
    const version = versions.filter((v) => v.entryId === entry.id).length + 1;
    versions.push({
      id: uuid(),
      entryId: entry.id,
      version,
      action,
      source,
      data,
      note,
      createdAt: now(),
    });
  };

  return {
    listPublished: (type) =>
      Promise.resolve(
        [...entries.values()].filter((e) => e.type === type && !e.deletedAt && e.published),
      ),
    list: (type) =>
      Promise.resolve(
        [...entries.values()].filter((e) => !e.deletedAt && (!type || e.type === type)),
      ),
    reorder(ids) {
      ids.forEach((id, index) => {
        const entry = entries.get(id);
        if (entry && !entry.deletedAt) entry.sortOrder = index;
      });
      return Promise.resolve();
    },
    get: (id) => Promise.resolve(entries.get(id) ?? null),
    saveDraft(id, type: ContentType, data, source) {
      if (id === null) {
        const entry: ContentEntry = {
          id: uuid(),
          type,
          draft: data,
          published: null,
          sortOrder: 0,
          publishedAt: null,
          deletedAt: null,
          createdAt: now(),
          updatedAt: now(),
        };
        entries.set(entry.id, entry);
        log(entry, 'create', source, data);
        return Promise.resolve(entry);
      }
      const entry = need(id);
      entry.draft = data;
      log(entry, 'update', source, data);
      return Promise.resolve(entry);
    },
    publish(id, source) {
      const entry = need(id);
      if (!entry.draft) throw new NotFoundError();
      entry.published = entry.draft;
      entry.draft = null;
      entry.publishedAt = now();
      log(entry, 'publish', source, entry.published);
      return Promise.resolve(entry);
    },
    restoreVersion(id, version) {
      const entry = need(id);
      const old = versions.find((v) => v.entryId === id && v.version === version && v.data);
      if (!old) throw new NotFoundError();
      entry.draft = old.data;
      log(entry, 'restore', 'restore', old.data, `restored from version ${version}`);
      return Promise.resolve(entry);
    },
    setTrashed(id, trashed, source) {
      const entry = need(id, { trashed: !trashed });
      entry.deletedAt = trashed ? now() : null;
      log(entry, trashed ? 'trash' : 'untrash', source, null);
      return Promise.resolve(entry);
    },
    listTrash: () => Promise.resolve([...entries.values()].filter((e) => e.deletedAt)),
    deletePermanently(id) {
      const entry = entries.get(id);
      if (!entry?.deletedAt)
        throw new ConflictError('Only items in Trash can be permanently deleted');
      entries.delete(id);
      return Promise.resolve();
    },
    history: (id) =>
      Promise.resolve(
        versions.filter((v) => v.entryId === id).sort((a, b) => b.version - a.version),
      ),
    recentActivity: (limit) => Promise.resolve([...versions].reverse().slice(0, limit)),
  };
}
