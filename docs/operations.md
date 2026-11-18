# Running the site (operations)

## Backups

- **Content copy:** `pnpm backup` saves a readable file with all content (drafts, published versions, Trash and upload records) to `backups/` on your computer (never uploaded to GitHub).
  It changes nothing. Do it before big changes and about once a month. Pictures and files stay in Supabase storage; the backup lists them.
- **Database:** use Supabase's own backups for the whole database (Dashboard > Database > Backups). Plans differ in how far back you can go; check yours.
- **Undo inside the dashboard:** every save is kept in each item's History, and the Trash keeps deleted items until you delete them forever.

## Something is wrong with the live site

1. **A bad website version:** Dashboard > Deployments > Production, choose the last version that was fine, **Roll back** (type `ROLLBACK`). This changes the code, not your content.
2. **A content mistake:** open the item > History > Restore the old version as a draft > Publish.
3. **Need time to fix something:** Dashboard > Settings > Maintenance mode. Visitors see a "back soon" page; the dashboard keeps working. Turn it off the same way.
4. **Errors reported by the site:** Dashboard > Website errors.
   Right after a release you may see a few errors such as `'text/html' is not a valid JavaScript MIME type` or `Failed to fetch dynamically imported module`. They come from a browser tab that was **already open on the old version**: the old page file no longer exists after the release. Since 18 November 2026 the website reloads such a tab by itself once (`apps/web/src/newVersion.ts`, tested), so visitors no longer see "Something went wrong". A few such lines in the minutes after a release are normal; clear them with "Clear". Lines that keep coming long after a release are not this effect.
5. **The dashboard cannot reach the server on your computer:** run `pnpm dev:stop`, then `pnpm dev`. (Stop `pnpm dev` with Ctrl+C, never Ctrl+Z.)

## Routine

- **Daily clean-up** (`/api/cron/purge`, run by Vercel Cron with `CRON_SECRET`): removes notifications after 30 days, deployments after 30 days, AI suggestions after 90 days,
  expired sign-in codes and tokens, page views after 400 days and uploads that were never finished.
- **Dependency audit:** CI runs it on every push. Look at red results; most are fixed by `pnpm update` and a test run.
- **Passwords and keys:** rotate when someone else could have seen them, and at least once a year: the administrator password (Supabase > Authentication > Users), the Vercel token
  (`VERCEL_TOKEN`, expires by itself), `CRON_SECRET`, `VERCEL_WEBHOOK_SECRET`. Disconnect AI applications you no longer use (Dashboard > AI assistant).

## If a secret leaked (a token, key or password was pasted or committed)

1. **Replace it immediately** at its source (Supabase, Vercel, GitHub, ...), then update `.env` and the hosting settings. Replacing matters more than removing it from view.
2. If it was **committed**, it stays in git history even after the file is fixed. Say so; removing it from history is a separate, deliberate step that needs your approval (it rewrites the repository).
3. Check the AI assistant page for connections you do not recognise and disconnect them; sign out and back in to the dashboard.

## Checks that run on every push (CI)

Format, lint (strict), type check, all tests (including the secret scan and the accessibility checks), the build, and the dependency audit.
The secret scan of the **built** websites runs in `pnpm check` on your computer. To also run it on GitHub, add this step after the build step in `.github/workflows/ci.yml`
(GitHub only accepts that file from a login with the `workflow` permission, so edit it on github.com or with a token that has that permission):

```yaml
- name: Secret scan of the built sites
  run: pnpm exec vitest run tests/secrets.test.ts
```

Database checks (`pnpm test:db`) need a local Postgres and are run on your computer: `PG_BIN=/opt/homebrew/opt/postgresql@18/bin pnpm test:db`.
