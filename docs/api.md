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
- Publishing validates strictly (e.g. a project needs valid GitHub and Live Demo URLs) and returns `422` with the problems.
- Restoring a version (`POST /api/history/:id/restore`) creates a new draft only.
- `DELETE /api/drafts/:id` moves to Trash. `DELETE /api/trash/:id` permanently deletes, and only works on items already in Trash.
- Admin responses include `state` (`draft` / `published` / `modified`) and `missingTranslations` (paths where only one of English/Arabic is filled).

## Errors

Always `{ "error": { "code": "...", "message": "...", "details"?: ... } }`. Codes: `invalid_request` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404, `conflict`/`nothing_to_publish` 409, `validation_failed` 422, `rate_limited` 429.

## Security notes

- CORS uses an explicit allow-list (`CORS_ORIGINS`). Security headers are on. Request bodies are limited to 1 MB.
- Rate limits: login 5/min, reset 3/min, admin 120/min, per IP. They are in-memory, so on serverless each instance counts separately: a best-effort brake. A shared limiter (e.g. Upstash) is a later hardening step.
- The service-role key is used only in `supabase-store.ts` on the server. Never put it in a `VITE_` variable.
- Automatic logout after inactivity is done by the admin app (idle timer that discards the token). Tokens also expire on their own (Supabase default 1 hour).

## Running locally

Fill `.env` (see `.env.example`), then `pnpm dev:api`. The server refuses to start if required settings are missing.

## Not built yet

Uploads, notifications, deployments, MCP and analytics endpoints.
