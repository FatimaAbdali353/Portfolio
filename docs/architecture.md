# Architecture (Phase 1 foundation)

- **Monorepo:** pnpm workspaces (`apps/*`, `packages/*`). Shared packages are consumed as TypeScript source (`exports` points to `src/index.ts`), so there is no separate package build step.
- **TypeScript:** `tsconfig.base.json` enables `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and unused checks. Every workspace extends it.
- **Quality:** ESLint `strictTypeChecked` with `no-explicit-any` as an error, Prettier, Vitest.
- **API:** Hono. `createApp(env)` is separate from `server.ts` so tests call `app.request()` directly and the same app can later be mounted on Vercel. Environment is validated with Zod at startup; CORS uses an explicit allow-list.
- **Not yet decided or built:** Tailwind/shadcn/Motion/GSAP/Router/TanStack Query (added with the web phase), Supabase schema (Phase 2), MCP transport and OAuth (after a feasibility spike).

## Environments

| Branch | Deploys to        | Data                        | Gate                                       |
| ------ | ----------------- | --------------------------- | ------------------------------------------ |
| `dev`  | Vercel preview    | dev Supabase project        | CI                                         |
| `uat`  | Vercel preview    | uat Supabase project        | CI                                         |
| `main` | Vercel production | production Supabase project | PR with owner approval and required checks |

Per-environment values live in Vercel environment variables. `.env.example` lists the names. Service-role keys are server-only and never use the `VITE_` prefix.
