# Portfolio

Personal portfolio: public site (English and Arabic), admin dashboard, REST API and an AI assistant (MCP) server in one pnpm monorepo.
Status: everything is built and tested; going live is a separate approved step (`docs/launch-checklist.md`).

## Requirements

- Node.js >= 22 (`.nvmrc`)
- pnpm 11 (`packageManager` in `package.json`)

## Quick start

```bash
pnpm install
cp .env.example .env     # fill in values; never commit .env
pnpm dev                 # web :5173, admin :5174, api :8787 (stop with Ctrl+C, never Ctrl+Z)
pnpm dev:stop            # stops leftover or frozen dev servers, then run pnpm dev again
pnpm check               # format, lint, typecheck, test, build
```

## Scripts

| Script                                           | Purpose                                  |
| ------------------------------------------------ | ---------------------------------------- |
| `pnpm dev` / `dev:web` / `dev:admin` / `dev:api` | Run dev servers                          |
| `pnpm dev:stop`                                  | Stop leftover or frozen dev servers      |
| `pnpm backup`                                    | Save a readable copy of all content      |
| `pnpm test:db`                                   | Database checks in a throwaway Postgres  |
| `pnpm build`                                     | Build every workspace                    |
| `pnpm lint` / `format` / `format:check`          | ESLint (strict, type-aware) and Prettier |
| `pnpm typecheck`                                 | `tsc` in strict mode for all workspaces  |
| `pnpm test`                                      | Vitest                                   |
| `pnpm check`                                     | Everything CI runs                       |

## Layout

```
apps/web          public portfolio (Vite + React)
apps/admin        admin dashboard (Vite + React)
apps/api          Hono REST API
apps/mcp-server   AI assistant (MCP tools and OAuth), mounted by the API
packages/types    shared types and Zod schemas
packages/utils    shared utilities
packages/ui       shared UI components
supabase/         database migrations
tests/  docs/     cross-cutting tests and documentation
legacy/           previous portfolio, kept for reference only; not part of the workspace
```

## Docs

- [Architecture and environments](docs/architecture.md)
- [Security overview](docs/security.md) and [launch checklist](docs/launch-checklist.md)
- [Running the site (backups, rollback, secrets)](docs/operations.md)
- [Branching and deployment workflow](docs/workflow.md)
- [Content pipeline and importing old content](docs/content-pipeline.md)
- [Database](docs/database.md) and [API](docs/api.md)
- [Design system](docs/design-system.md) and [public website](docs/web-shell.md)
- [Admin dashboard](docs/admin.md)
- [AI assistant (MCP server)](docs/mcp.md)
- [Setup guide: deployments, AI assistant, going live](docs/setup-guide.md)
- [Visitor analytics](docs/analytics.md)
- [Search engines, social sharing and speed](docs/seo-and-performance.md)
