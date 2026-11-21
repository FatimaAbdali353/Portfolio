# API

Hono REST API in `apps/api`. No version prefix. Interactive docs: `/api/docs` (Swagger UI), spec: `/api/openapi.json`.
A test fails if a route is added without being documented in `apps/api/src/openapi.ts`.

## Access model

| Who                              | Can do                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| Anyone                           | `GET /api/health`, `GET /api/content/:type` (published content only), login, password reset |
| The administrator (Bearer token) | Everything under drafts, publish, history, trash                                            |

One administrator only: a token is accepted only if its verified email equals `ADMIN_EMAIL`.
Wrong email and wrong password return the same error. Password reset always answers `202`.
Disable public sign-ups in Supabase (Authentication > Sign In / Providers) so nobody else can create an account.

## Workflow

`POST /api/drafts` -> `PUT /api/drafts/:id` -> `POST /api/publish/:id`.

- Drafts accept unfinished values; unknown fields are rejected.
- Publishing validates strictly (e.g. a project needs a valid GitHub URL; the Live Demo link was retired on 21 November 2026, old stored values are accepted but never sent to visitors) and returns `422` with the problems.
- Restoring a version (`POST /api/history/:id/restore`) creates a new draft only.
- `DELETE /api/drafts/:id` moves to Trash. `DELETE /api/trash/:id` permanently deletes, and only works on items already in Trash.
- Admin responses include `state` (`draft` / `published` / `modified`) and `missingTranslations` (paths where only one of English/Arabic is filled).

## Errors

Always `{ "error": { "code": "...", "message": "...", "details"?: ... } }`. Codes: `invalid_request` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict`/`nothing_to_publish` 409, `validation_failed` 422, `rate_limited` 429.

## Security notes

- CORS uses an explicit allow-list (`CORS_ORIGINS`). Security headers are on. Request bodies are limited to 1 MB.
- Rate limits: login 5/min, reset 3/min, admin 120/min, per IP (the address the platform sets: `x-vercel-forwarded-for`, then `x-real-ip`, and only then the first `x-forwarded-for` entry, so a caller cannot get a fresh allowance by inventing a header; `apps/api/src/rate-limit.ts`). They are in-memory, so on serverless each instance counts separately: a best-effort brake. A shared limiter (e.g. Upstash) is a later hardening step.
- The service-role key is used only in `supabase-store.ts` on the server. Never put it in a `VITE_` variable.
- Automatic logout after inactivity is done by the admin app (idle timer that discards the token). Tokens also expire on their own (Supabase default 1 hour).
- **Sign-out is real:** the Sign out button and the idle timer call `POST /api/auth/logout`, which ends the session at Supabase (`/auth/v1/logout?scope=local`), so a token that was copied or leaked stops working at once instead of at its expiry. When the server itself refused the token (a `401`), the dashboard only forgets it.

## Running locally

Fill `.env` (see `.env.example`), then `pnpm dev:api`. The server refuses to start if required settings are missing.

## Uploads (screenshots and certificates)

Vercel limits a request to about 4.5 MB, so files do **not** go through the API. Flow:

1. `POST /api/uploads` with `{ kind, entryId, filename, mimeType, sizeBytes }` (add `replaceId` to replace one). Returns a one-time `signedUrl` and `token`.
2. The browser uploads the file to that link (supabase-js `uploadToSignedUrl`) into the **private** `originals` bucket.
3. `POST /api/uploads/:id/complete`. The API downloads the file and checks it: the real type from the file's first bytes
   (PNG, JPEG, WebP, PDF only; never the filename), size, not corrupt, not too many pixels. Failed checks delete the file
   and return `422`. Images get two public WebP copies in the `previews` bucket (large: 1600 px wide for screenshots,
   1200 for certificates; thumbnail: 480 px). Re-encoding removes EXIF/GPS data.

Rules: images up to 10 MB, PDFs up to 15 MB. PDFs are allowed only as `certificate_file` and have **no public preview**
(to show a certificate publicly, also upload an image as `certificate_image`). SVG is rejected.
A `project_screenshot` must belong to a project, certificates to a certificate.

The downloadable CV is a `cv_file` (PDF only, up to 5 MB) that belongs to the `cv` site setting. It is the one PDF that
**does** get a public copy (`previews/cv/<setting id>/<upload id>.pdf`, a new name for every upload). The `cv` setting
stores its `uploadId`; once published, `GET /api/content/site_setting` returns that file in the setting's `media`.
The website falls back to the bundled `/Fatima_Hasan_CV.pdf` when no CV has been published.

Other endpoints: `GET /api/uploads?entryId=&kind=`, `POST /api/uploads/reorder`, `DELETE /api/uploads/:id` (removes all
files), `GET /api/uploads/:id/original` (admin only; a link that expires in 60 seconds). Originals have no public address.
Public content from `GET /api/content/:type` includes `media` (preview and thumbnail URLs, in the order you arranged them).

Known limits:

- Supabase's CDN may keep serving a deleted public preview for up to about an hour. Preview addresses are long random links.
- Uploads started but never finished are removed by the scheduled cleanup (below) after 24 hours.

## Notifications

Dashboard only (no email). One list, newest first, no categories.

- `GET /api/notifications?limit=&before=` returns `items`, `unread` and `nextBefore` (pass it as `before` to load older ones).
- `GET /api/notifications/unread-count` is cheap; the sidebar can poll it to show the count and colored dot.
- `POST /api/notifications/:id/open` marks it read the first time it is opened. There is no manual read/unread control,
  and no way to delete one or clear all.
- Notifications are created automatically for: publishing, permanent deletion and rejected uploads.
  Deployment and MCP notifications will be created the same way when those features are built.
  A failed notification never breaks the action that triggered it.

## Scheduled cleanup

`GET /api/cron/purge` deletes notifications and deployments older than 30 days, MCP prompt history older than 90 days, and
uploads that were started but never finished (older than 24 hours, including their files). It needs the header
`Authorization: Bearer <CRON_SECRET>`; without `CRON_SECRET` set (32+ characters) it answers `503`.
Vercel Cron sends that header automatically once `CRON_SECRET` is set as an environment variable. When the API gets its own
Vercel project, add to its `vercel.json`:

```json
{ "crons": [{ "path": "/api/cron/purge", "schedule": "17 3 * * *" }] }
```

Create a secret with `openssl rand -hex 32`. It is set in Vercel, never committed.

## Not built yet

Deployments (Vercel history and rollback), MCP and analytics endpoints.

## Ordering, website errors, new password, maintenance (Phase 5C)

- `POST /api/reorder` `{ ids }` (administrator): puts the items of **one section** in that order (sort order 0, 1, 2...). All items must exist, not be in
  the Trash, and be of the same kind (`404` / `422` otherwise). The public list (`GET /api/content/:type`) follows this order. The dashboard offers it
  for projects, skills and skill categories (the other sections are ordered by date or by a fixed order on the website).
- `GET /api/errors?limit=` and `DELETE /api/errors` (administrator): the technical errors the website reported through `POST /api/errors`
  (message, optional stack, page path without query string; nothing about visitors). `DELETE` clears them all.
- `POST /api/auth/update-password` `{ accessToken, password }` (public, 5 per minute per IP): sets a new password using the recovery token from the
  reset email. The token must belong to the administrator (otherwise the same `401` as an invalid token), the password needs 12 to 128 characters, and a
  notification is recorded. The change itself is made by Supabase Auth with the recovery token (no service key involved).
  - Set `PASSWORD_RESET_REDIRECT_URL` to the admin page, for example `http://localhost:5174/reset-password`, and add the same address to
    **Authentication > URL Configuration > Redirect URLs** in Supabase. Without both, the email link cannot open the page.
- **Maintenance mode** is the `maintenance` site setting: `enabled` (true or false, required) and an optional bilingual `value` message. It is edited
  and published like any setting; when the published value is `enabled: true` the website shows the maintenance page instead of every page.

## Deployments and rollback (Phase 6)

- `GET /api/deployments?environment=dev|uat|main&limit=` (administrator): the website versions Vercel built (kept 30 days in the `deployments` table),
  newest first, plus `configured` (is the Vercel connection set up) and `currentProductionId` (best effort).
- `POST /api/deployments/sync`: copies the latest 50 versions from Vercel (only `dev`, `uat` and `main` branches are tracked). `503 deployments_disabled`
  until `VERCEL_TOKEN`, `VERCEL_TEAM_ID` and `WEBSITE_PROJECT_ID` are set; `502 vercel_error` if Vercel refuses.
- `POST /api/deployments/:id/rollback` `{ "confirm": "ROLLBACK" }`: points **production** traffic at an earlier version
  (`POST /v1/projects/{projectId}/rollback/{deploymentId}` at Vercel). Only `main` versions that built successfully, never the one already live
  (`409`). It changes the website's code only, not content. Limited to 3 per minute; a notification is recorded.
- `POST /api/webhooks/vercel` (public, `x-vercel-signature` = HMAC-SHA1 of the body with `VERCEL_WEBHOOK_SECRET`): keeps the list up to date as Vercel
  builds, and adds a notification when a version goes live or fails to build.
- Setup (nothing here has been done for you): create a Vercel access token, copy the team id and project id, set `VERCEL_TOKEN`, `VERCEL_TEAM_ID`,
  `WEBSITE_PROJECT_ID` (the website project; never `VERCEL_PROJECT_ID`, which Vercel fills with the API's own project); add a webhook in the Vercel project (Settings > Webhooks) for the `deployment.*` events pointing at
  `https://<your api>/api/webhooks/vercel` with the same secret as `VERCEL_WEBHOOK_SECRET`. The token is a secret: only ever in the API's environment.

## AI assistant endpoints (Phase 7)

Administrator endpoints: `GET /api/oauth/clients/:id`, `POST /api/oauth/authorize` (approve or deny a new application; returns `redirectTo`),
`GET /api/oauth/connections`, `DELETE /api/oauth/connections/:id`, `GET /api/proposals?decision=`, `POST /api/proposals/:id/approve` (saves the changes as
drafts only) and `POST /api/proposals/:id/reject`. The assistant's own addresses (`/mcp`, `/oauth/*`, `/.well-known/*`) are described in `docs/mcp.md`.

## Analytics (Phase 8)

`POST /api/analytics/pageview` (public, 120 per minute per IP, always `204`; see `docs/analytics.md` for what is and is not counted) and
`GET /api/analytics?days=` (administrator: total, one entry per day, top pages, referrers, languages, devices).
