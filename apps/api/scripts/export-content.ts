/**
 * Saves a readable copy of all content to the backups/ folder (which is never uploaded to GitHub).
 *
 *   pnpm backup
 *
 * Read-only: nothing in the database is changed. Uses the service-role key from .env, so it runs on this computer only.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { backupFileName, buildBackup } from '../src/backup';
import { loadEnv, requireServerEnv } from '../src/env';
import { createSupabaseStore } from '../src/supabase-store';
import { createSupabaseUploadStore } from '../src/upload-store';

const r = requireServerEnv(loadEnv());
const store = createSupabaseStore(r.supabaseUrl, r.supabaseServiceRoleKey);
const uploads = createSupabaseUploadStore(r.supabaseUrl, r.supabaseServiceRoleKey);
const now = new Date();

const backup = buildBackup({
  entries: await store.list(),
  trash: await store.listTrash(),
  uploads: await uploads.list({}),
  now,
});
const folder = join(process.cwd(), '..', '..', 'backups');
mkdirSync(folder, { recursive: true });
const file = join(folder, backupFileName(now));
writeFileSync(file, JSON.stringify(backup, null, 2), { mode: 0o600 });
console.log(
  `Saved ${String(backup.counts.entries)} items, ${String(backup.counts.trash)} in the Trash and ${String(backup.counts.uploads)} upload records to:\n  ${file}`,
);
console.log('Keep it somewhere safe. It contains your drafts. It is not uploaded to GitHub.');
