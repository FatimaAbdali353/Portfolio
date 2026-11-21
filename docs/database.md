# Database (Supabase PostgreSQL)

Migrations live in `supabase/migrations/` and are applied in filename order.

## Content model

`content_entries` holds one row per content item (project, certificate, skill, education, ...).
Both languages live inside the JSON (`{"title": {"en": "...", "ar": "..."}}`).

| Column       | Meaning                                            |
| ------------ | -------------------------------------------------- |
| `draft`      | Private working copy. `null` = no pending changes. |
| `published`  | What visitors see. `null` = never published.       |
| `deleted_at` | Set = item is in Trash.                            |

`content_versions` is an append-only history (create, update, publish, trash, untrash, restore) with
the source (`dashboard`, `mcp`, `restore`, `system`). MCP changes therefore appear in history.

## Operations (SQL functions, backend-only)

`save_draft`, `publish_entry`, `restore_version` (creates a new draft, never overwrites public content),
`set_entry_trashed`, `purge_expired`. Each changes the entry and writes history in one transaction.

## Other tables

`uploads`, `notifications` (30 days), `mcp_prompt_history` (90 days), `deployments` (30 days), `error_logs`.
`purge_expired()` performs the cleanup; it still has to be scheduled (Vercel Cron or pg_cron).
Visitor analytics is a later migration, kept separate from `error_logs`.

## Uploads

Migration `20261121000001_cv_upload.sql` adds the `cv_file` upload kind and lets the public `previews` bucket hold PDFs (for the CV in Settings).

`uploads` rows are `pending` until the API verifies the file, then `ready` (migration 6). Originals live in the private
`originals` bucket; `preview_path` and `thumb_path` point to optimized copies in the public `previews` bucket.

## Security

- RLS is enabled on every table with **no** policies for `anon`/`authenticated`; they can read and write nothing.
- Functions and tables are granted to `service_role` only. The backend is the single access path.
- Storage: `originals` bucket is private; `previews` is public. Neither has direct client policies.
- Publishing rules (e.g. a project needs a valid GitHub URL) are enforced in the API with Zod before `publish_entry` runs.

## Testing

`pnpm test:db` starts a throwaway local Postgres, applies every migration and runs `tests/db/smoke.sql`.
It needs Postgres server binaries (`brew install postgresql@18`) and touches nothing else.
