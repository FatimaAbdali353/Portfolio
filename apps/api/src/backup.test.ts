import type { ContentEntry } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import { backupFileName, buildBackup } from './backup';

const entry = (id: string): ContentEntry => ({
  id,
  type: 'skill_category',
  draft: null,
  published: { name: { en: 'A', ar: 'ا' } },
  sortOrder: 0,
  publishedAt: null,
  deletedAt: null,
  createdAt: 'x',
  updatedAt: 'x',
});

describe('backup', () => {
  it('counts and keeps everything it was given, with a note about the files', () => {
    const file = buildBackup({
      entries: [entry('1'), entry('2')],
      trash: [entry('3')],
      uploads: [],
      now: new Date('2026-11-18T09:30:00.123Z'),
    });
    expect(file).toMatchObject({
      app: 'portfolio',
      format: 1,
      exportedAt: '2026-11-18T09:30:00.123Z',
      counts: { entries: 2, trash: 1, uploads: 0 },
    });
    expect(file.entries.map((e) => e.id)).toEqual(['1', '2']);
    expect(file.trash[0]?.id).toBe('3');
    expect(file.note).toMatch(/Supabase storage/);
    expect(JSON.parse(JSON.stringify(file))).toEqual(file); // plain data that survives being saved as JSON
  });
  it('names the file by date and time, without awkward characters', () => {
    expect(backupFileName(new Date('2026-11-18T09:30:00.123Z'))).toBe(
      'portfolio-backup-2026-11-18T09-30-00Z.json',
    );
  });
});
