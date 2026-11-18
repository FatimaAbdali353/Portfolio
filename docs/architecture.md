# Architecture

A personal portfolio made of four programs that share code, all in one pnpm monorepo.

```
 Visitors ── website (apps/web) ──┐
 Owner ───── dashboard (apps/admin) ──┼──> API (apps/api, Hono) ──> Supabase (database, storage, sign-in)
 AI assistant (Claude…) ── /mcp ──┘          │  └─ Vercel (deployments, rollback)
                                              └─ AI assistant door (apps/mcp-server, mounted in the API)
```

- **Website (`apps/web`):** React, Vite, Tailwind 4. English and Arabic (right-to-left), two color palettes, light and dark. Pages load on demand. Reads published content from the API.
- **Dashboard (`apps/admin`):** React, Vite. English only. Signs in the single administrator, edits content as drafts, publishes, uploads files, history, Trash, settings, maintenance mode, notifications, errors, analytics, deployments and rollback, AI assistant approval.
- **API (`apps/api`):** Hono. The only program that talks to the database (with the server-only service key). `createApp()` is separate from the server so tests call it directly, and it runs either as a local server (`server.ts`) or as one Vercel function (`vercel-entry.ts`).
- **AI assistant (`apps/mcp-server`):** the Model Context Protocol tools and OAuth sign-in, mounted by the API at `/mcp`, `/oauth/*` and `/.well-known/*`. It can read and suggest, never publish.
- **Shared code:** `packages/types` (Zod schemas and types), `packages/utils`, `packages/ui` (design system, theme tokens, controls).
- **Database (`supabase/migrations`):** Postgres with row-level security and no policies (browsers get nothing), content as draft/published JSON with full version history, uploads, notifications, deployments, sign-in tables, page views. Functions do each change and its history entry in one step.

## Content model in one paragraph

Every item (project, experience, education, certificate, skill, About card, contact link, setting) is one row with a **draft** and a **published** copy and every text in both languages
(`{en, ar}`). The website shows only the published copy. The dashboard edits drafts; publishing validates strictly and then copies draft to published. Deleting moves to a Trash first. Every change is
recorded with its source (dashboard, AI assistant, restore, system), and an old version can be restored as a new draft.

## Environments

| Branch | Deploys to        | Data            | Gate                                                                  |
| ------ | ----------------- | --------------- | --------------------------------------------------------------------- |
| `dev`  | Vercel preview    | testing data    | CI                                                                    |
| `uat`  | Vercel preview    | testing data    | CI                                                                    |
| `main` | Vercel production | production data | **your explicit approval** (branch protection was left off by choice) |

Per-environment values live in Vercel environment variables; `.env.example` lists the names. Service keys are server-only and never use the `VITE_` prefix (a test enforces it).
Only a build with `VITE_APP_ENV=production` may be indexed by search engines.

## Quality rules

TypeScript strict mode (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), ESLint `strictTypeChecked` with `no-explicit-any` as an error, Prettier, Vitest (unit, API, whole-dashboard flows against an in-memory copy of the API, accessibility with axe, secret scan),
and database checks against a throwaway Postgres (`pnpm test:db`). CI runs all of it plus the build and a dependency audit.

## More

[Security](security.md) · [Launch checklist](launch-checklist.md) · [Operations](operations.md) · [Database](database.md) · [API](api.md) · [Admin](admin.md) · [AI assistant](mcp.md) · [Analytics](analytics.md) · [Design system](design-system.md) · [Website](web-shell.md) · [SEO and speed](seo-and-performance.md) · [Workflow](workflow.md)
