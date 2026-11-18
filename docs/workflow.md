# Workflow

Flow: your working branch -> `dev` -> `uat` -> `main`. Only `main` is production.

## Rules

- **Nothing goes to production (`main`) without your explicit approval.** GitHub branch protection was left off by your choice, so nothing technical stops a merge: the approval is yours.
- Commits go to `dev`; `uat` is updated from `dev` (fast-forward) after you approve; `main` only by an approved pull request from `uat`.
- `dev` and `uat` are deployed as previews with **testing** settings; production settings exist only on the production deployment.

## Every push is checked (CI, `.github/workflows/ci.yml`)

Format check, lint, type check, tests, build, and a dependency audit (`pnpm audit --audit-level high`). The extra secret scan of the built files is part of `pnpm check` on your computer (see `docs/operations.md` to add it to GitHub too).
An advisory in a build-only tool currently keeps the audit step red (see `docs/security.md`, open items).

## Before you push (on your computer)

`pnpm check` (format, lint, types, tests, build, secret scan of the built sites). Database changes also need `PG_BIN=/opt/homebrew/opt/postgresql@18/bin pnpm test:db`.

## Everyday commands

| Command         | What it does                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `pnpm dev`      | Starts the website (5173), dashboard (5174) and API (8787). Stop with **Ctrl+C**, never Ctrl+Z |
| `pnpm dev:stop` | Stops leftover or frozen dev servers (`--list` only shows them)                                |
| `pnpm backup`   | Saves a readable copy of all content to `backups/` (read-only)                                 |
| `pnpm check`    | Everything CI runs                                                                             |

Going live is a separate, approved process: `docs/launch-checklist.md`.
