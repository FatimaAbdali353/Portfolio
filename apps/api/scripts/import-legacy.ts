/**
 * Imports the owner's old portfolio content (legacy/backup.sql) into the database as DRAFTS.
 *
 *   pnpm --filter @portfolio/api import:legacy                      dry run: shows the plan, changes nothing
 *   pnpm --filter @portfolio/api import:legacy --apply              creates the drafts (and copies the screenshots)
 *   pnpm --filter @portfolio/api import:legacy --apply --publish     ALSO publishes them (development database only!)
 *
 * Safe to run twice: items that already exist are skipped. Uses the service-role key, so it runs on this computer only.
 */
import type { ContentEntry, ContentType } from '@portfolio/types';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnv, requireServerEnv } from '../src/env';
import { makePreviews, sniffMime } from '../src/images';
import { PLACEHOLDER_DEMO, PLACEHOLDER_GITHUB, planLegacyImport } from '../src/legacy-import';
import type { PlannedItem } from '../src/legacy-import';
import { createSupabaseStorage } from '../src/storage';
import type { StorageAdapter } from '../src/storage';
import { createSupabaseStore } from '../src/supabase-store';
import { createSupabaseUploadStore } from '../src/upload-store';
import type { UploadStore } from '../src/upload-store';

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const publish = args.has('--publish');
const withImages = !args.has('--no-images');

const sql = readFileSync(join(process.cwd(), '..', '..', 'legacy', 'backup.sql'), 'utf8');
const plan = planLegacyImport(sql);

type Data = Record<string, unknown>;
const text = (value: unknown): string => (value as { en?: string } | undefined)?.en ?? '';
/** What makes an existing entry "the same" as a planned one. */
function identityOf(type: ContentType, data: Data): string {
  switch (type) {
    case 'project':
      return text(data['title']);
    case 'experience':
      return `${text(data['organization'])}|${text(data['role'])}`;
    case 'skill':
      return String(data['name']);
    case 'skill_category':
      return text(data['name']);
    case 'contact_link':
      return String(data['kind']);
    case 'site_setting':
      return String(data['key']);
    default:
      return '';
  }
}

console.log(`\nLegacy content found: ${plan.length} items`);
for (const type of [
  'site_setting',
  'contact_link',
  'skill_category',
  'skill',
  'project',
  'experience',
] as const) {
  const items = plan.filter((p) => p.type === type);
  const extra =
    type === 'project'
      ? ` (${items.reduce((n, p) => n + (p.imageUrls?.length ?? 0), 0)} screenshots)`
      : '';
  console.log(`  ${type.padEnd(15)} ${String(items.length).padStart(3)}${extra}`);
}
console.log('\nAssumptions to review (nothing here is invented as fact):');
console.log(
  `  - Project status is set to "completed" (the old site showed every project as active).`,
);
console.log(
  `  - Project GitHub / Live Demo links are PLACEHOLDERS: ${PLACEHOLDER_GITHUB} and ${PLACEHOLDER_DEMO}`,
);
console.log(
  '  - Project categories are suggestions taken from the descriptions. No project dates (the old data has none).',
);
console.log('  - All Arabic text is left empty; nothing is auto-translated.');
console.log(
  '  - No education, certificates, interests, goals or fun facts exist in the old data, so none are created.',
);

if (!apply) {
  console.log(
    '\nDRY RUN: nothing was changed. Add --apply to create the drafts' +
      ' (and --publish to also publish them in the dev database).\n',
  );
  process.exit(0);
}

const env = loadEnv();
const r = requireServerEnv(env);
const store = createSupabaseStore(r.supabaseUrl, r.supabaseServiceRoleKey);
const uploads = createSupabaseUploadStore(r.supabaseUrl, r.supabaseServiceRoleKey);
const storage = createSupabaseStorage(r.supabaseUrl, r.supabaseServiceRoleKey);

async function copyScreenshot(
  url: string,
  entryId: string,
  sortOrder: number,
  uploadStore: UploadStore,
  files: StorageAdapter,
): Promise<string | null> {
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) return null;
  const bytes = Buffer.from(await res.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime || mime === 'application/pdf' || bytes.length > 10 * 1024 * 1024) return null;
  const id = randomUUID();
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[mime];
  const path = `project/${entryId}/${id}.${ext}`;
  const filename = decodeURIComponent(url.split('/').pop() ?? 'screenshot');
  await uploadStore.createPending({
    id,
    entryId,
    kind: 'project_screenshot',
    path,
    mimeType: mime,
    sizeBytes: bytes.length,
    originalFilename: filename,
    replacesId: null,
  });
  await files.put('originals', path, bytes, mime);
  const made = await makePreviews(bytes, 1600);
  const base = `project/${entryId}/${id}`;
  await files.put('previews', `${base}/preview.webp`, made.preview, 'image/webp');
  await files.put('previews', `${base}/thumb.webp`, made.thumb, 'image/webp');
  await uploadStore.markReady(id, {
    previewPath: `${base}/preview.webp`,
    thumbPath: `${base}/thumb.webp`,
    width: made.width,
    height: made.height,
    sizeBytes: bytes.length,
    sortOrder,
  });
  return id;
}

const existing = new Map<string, ContentEntry>();
for (const entry of await store.list()) {
  const data = (entry.draft ?? entry.published ?? {}) as Data;
  existing.set(`${entry.type}:${identityOf(entry.type, data)}`, entry);
}

const counts = { created: 0, skipped: 0, published: 0, images: 0, imageFailures: 0 };
const categoryIds = new Map<string, string>();

async function create(item: PlannedItem, data: Data): Promise<ContentEntry | null> {
  const key = `${item.type}:${item.identity}`;
  const found = existing.get(key);
  if (found) {
    counts.skipped++;
    return found;
  }
  const entry = await store.saveDraft(null, item.type, data, 'system');
  counts.created++;
  existing.set(key, entry);
  return entry;
}
async function maybePublish(entry: ContentEntry) {
  if (publish && entry.draft) {
    await store.publish(entry.id, 'system');
    counts.published++;
  }
}

// Order matters: categories first (skills point at them), then everything else.
for (const type of [
  'skill_category',
  'skill',
  'site_setting',
  'contact_link',
  'experience',
  'project',
] as const) {
  for (const item of plan.filter((p) => p.type === type)) {
    const alreadyThere = existing.has(`${item.type}:${item.identity}`);
    let data = item.data;
    if (type === 'skill')
      data = { ...data, categoryId: categoryIds.get(String(data['categoryId'])) };
    const entry = await create(item, data);
    if (!entry) continue;
    if (type === 'skill_category') categoryIds.set(item.identity, entry.id);
    if (!alreadyThere && type === 'project' && withImages && item.imageUrls?.length) {
      const ids: string[] = [];
      for (const [index, url] of item.imageUrls.entries()) {
        const id = await copyScreenshot(url, entry.id, index, uploads, storage);
        if (id) {
          ids.push(id);
          counts.images++;
        } else counts.imageFailures++;
      }
      const updated = await store.saveDraft(
        entry.id,
        'project',
        { ...data, screenshotIds: ids },
        'system',
      );
      await maybePublish(updated);
      console.log(
        `  project "${item.identity}": ${ids.length}/${item.imageUrls.length} screenshots copied`,
      );
    } else if (!alreadyThere) {
      await maybePublish(entry);
    }
  }
}

console.log(
  `\nDone. Created ${counts.created}, skipped ${counts.skipped} (already there), published ${counts.published}.`,
);
console.log(
  `Screenshots copied: ${counts.images}${counts.imageFailures ? `, failed: ${counts.imageFailures}` : ''}.\n`,
);
