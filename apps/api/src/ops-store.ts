import type { ErrorRecord, NotificationKind, NotificationRecord } from '@portfolio/types';
import { NOTIFICATION_KINDS } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { NotFoundError } from './errors';

/** Notifications and scheduled retention cleanup. */
export interface OpsStore {
  createNotification(input: {
    kind: NotificationKind;
    title: string;
    body?: string;
  }): Promise<void>;
  /** Newest first. `before` is the createdAt of the last item already shown. */
  listNotifications(limit: number, before?: string): Promise<NotificationRecord[]>;
  unreadCount(): Promise<number>;
  /** Marks read (only the first time) and returns the notification. */
  openNotification(id: string): Promise<NotificationRecord>;
  /** Records an unexpected website error. Technical details only: no user data. */
  logError(entry: { message: string; stack?: string; page?: string }): Promise<void>;
  /** Newest first. */
  listErrors(limit: number): Promise<ErrorRecord[]>;
  /** Removes every logged error (the administrator's "clear" button). */
  clearErrors(): Promise<void>;
  /** Deletes notifications and deployments older than 30 days and MCP prompt history older than 90 days. */
  purgeExpired(): Promise<void>;
}

const row = z.object({
  id: z.string(),
  kind: z.enum(NOTIFICATION_KINDS),
  title: z.string(),
  body: z.string().nullable(),
  read_at: z.string().nullable(),
  created_at: z.string(),
});
const toRecord = (value: unknown): NotificationRecord => {
  const r = row.parse(value);
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    body: r.body,
    readAt: r.read_at,
    createdAt: r.created_at,
  };
};

const errorRow = z.object({
  id: z.string(),
  message: z.string(),
  stack: z.string().nullable(),
  page: z.string().nullable(),
  created_at: z.string(),
});

interface Result {
  data: unknown;
  error: { message: string } | null;
}
const unwrap = (result: Result): unknown => {
  if (result.error) throw new Error(`Database error: ${result.error.message}`);
  return result.data;
};

export function createSupabaseOpsStore(url: string, serviceRoleKey: string): OpsStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async createNotification({ kind, title, body }) {
      unwrap(await db.from('notifications').insert({ kind, title, body: body ?? null }));
    },
    async listNotifications(limit, before) {
      let query = db.from('notifications').select('*');
      if (before) query = query.lt('created_at', before);
      const result: Result = await query.order('created_at', { ascending: false }).limit(limit);
      return z
        .array(z.unknown())
        .parse(unwrap(result) ?? [])
        .map(toRecord);
    },
    async unreadCount() {
      const { count, error } = await db
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      if (error) throw new Error(`Database error: ${error.message}`);
      return count ?? 0;
    },
    async openNotification(id) {
      // Only sets read_at while it is still empty, so re-opening never changes the time.
      unwrap(
        await db
          .from('notifications')
          .update({ read_at: new Date().toISOString() })
          .eq('id', id)
          .is('read_at', null),
      );
      const result: Result = await db.from('notifications').select('*').eq('id', id).maybeSingle();
      const data = unwrap(result);
      if (!data) throw new NotFoundError();
      return toRecord(data);
    },
    async logError({ message, stack, page }) {
      unwrap(
        await db.from('error_logs').insert({ message, stack: stack ?? null, page: page ?? null }),
      );
    },
    async listErrors(limit) {
      const result: Result = await db
        .from('error_logs')
        .select('id, message, stack, page, created_at')
        .order('created_at', { ascending: false })
        .limit(limit);
      return z
        .array(errorRow)
        .parse(unwrap(result) ?? [])
        .map((r) => ({
          id: r.id,
          message: r.message,
          stack: r.stack,
          page: r.page,
          createdAt: r.created_at,
        }));
    },
    async clearErrors() {
      unwrap(await db.from('error_logs').delete().not('id', 'is', null));
    },
    async purgeExpired() {
      unwrap(await db.rpc('purge_expired'));
    },
  };
}

export interface MemoryOpsStore extends OpsStore {
  errorLogs: { message: string; stack?: string; page?: string }[];
}

export function createMemoryOpsStore(now: () => Date = () => new Date()): MemoryOpsStore {
  const rows: NotificationRecord[] = [];
  const errorLogs: MemoryOpsStore['errorLogs'] = [];
  const errorRecords: ErrorRecord[] = [];
  let counter = 0;
  const store: MemoryOpsStore = {
    errorLogs,
    logError(entry) {
      errorLogs.push(entry);
      errorRecords.push({
        id: `10000000-0000-4000-8000-${String(errorRecords.length + 1).padStart(12, '0')}`,
        message: entry.message,
        stack: entry.stack ?? null,
        page: entry.page ?? null,
        createdAt: new Date(now().getTime() + errorRecords.length).toISOString(),
      });
      return Promise.resolve();
    },
    listErrors: (limit) =>
      Promise.resolve(
        [...errorRecords].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit),
      ),
    clearErrors() {
      errorLogs.length = 0;
      errorRecords.length = 0;
      return Promise.resolve();
    },
    createNotification({ kind, title, body }) {
      counter += 1;
      // The counter keeps ordering stable when several notifications share one clock tick.
      rows.push({
        id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
        kind,
        title,
        body: body ?? null,
        readAt: null,
        createdAt: new Date(now().getTime() + counter).toISOString(),
      });
      return Promise.resolve();
    },
    listNotifications: (limit, before) =>
      Promise.resolve(
        rows
          .filter((r) => !before || r.createdAt < before)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, limit),
      ),
    unreadCount: () => Promise.resolve(rows.filter((r) => r.readAt === null).length),
    openNotification(id) {
      const rec = rows.find((r) => r.id === id);
      if (!rec) throw new NotFoundError();
      rec.readAt ??= now().toISOString();
      return Promise.resolve(rec);
    },
    purgeExpired() {
      const cutoff = now().getTime() - 30 * 24 * 3600 * 1000;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (new Date(rows[i]?.createdAt ?? 0).getTime() < cutoff) rows.splice(i, 1);
      }
      return Promise.resolve();
    },
  };
  return store;
}
