import type { ContentEntry, UploadRecord } from '@portfolio/types';

/** A readable copy of all content, for safekeeping on the owner's computer. */
export interface BackupFile {
  app: 'portfolio';
  format: 1;
  exportedAt: string;
  /** Pictures and files themselves stay in Supabase storage; this file lists them. */
  note: string;
  counts: { entries: number; trash: number; uploads: number };
  entries: ContentEntry[];
  trash: ContentEntry[];
  uploads: UploadRecord[];
}

export function buildBackup(input: {
  entries: ContentEntry[];
  trash: ContentEntry[];
  uploads: UploadRecord[];
  now: Date;
}): BackupFile {
  return {
    app: 'portfolio',
    format: 1,
    exportedAt: input.now.toISOString(),
    note: 'Texts, drafts, published versions and the Trash are in this file. Uploaded pictures and files are kept in Supabase storage (this file only lists them).',
    counts: {
      entries: input.entries.length,
      trash: input.trash.length,
      uploads: input.uploads.length,
    },
    entries: input.entries,
    trash: input.trash,
    uploads: input.uploads,
  };
}

/** portfolio-backup-2026-11-18T09-30-00Z.json (no characters that are awkward in file names). */
export const backupFileName = (now: Date): string =>
  `portfolio-backup-${now
    .toISOString()
    .replace(/\.\d+Z$/, 'Z')
    .replace(/:/g, '-')}.json`;
