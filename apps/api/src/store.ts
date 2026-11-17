import type { ContentEntry, ContentType, ContentVersion } from '@portfolio/types';

export type ChangeSource = 'dashboard' | 'mcp' | 'system';

/** All content persistence. Implemented by Supabase in production and in memory for tests. */
export interface ContentStore {
  listPublished(type: ContentType): Promise<ContentEntry[]>;
  list(type?: ContentType): Promise<ContentEntry[]>;
  get(id: string): Promise<ContentEntry | null>;
  saveDraft(
    id: string | null,
    type: ContentType,
    data: Record<string, unknown>,
    source: ChangeSource,
  ): Promise<ContentEntry>;
  publish(id: string, source: ChangeSource): Promise<ContentEntry>;
  restoreVersion(id: string, version: number): Promise<ContentEntry>;
  setTrashed(id: string, trashed: boolean, source: ChangeSource): Promise<ContentEntry>;
  listTrash(): Promise<ContentEntry[]>;
  deletePermanently(id: string): Promise<void>;
  history(id: string): Promise<ContentVersion[]>;
  recentActivity(limit: number): Promise<ContentVersion[]>;
}
