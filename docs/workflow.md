# Workflow

Flow: feature branch -> `dev` -> `uat` -> `main`. Only `main` is production.

## One-time GitHub setup (owner)

Branch protection cannot be applied from the repo files. In GitHub, Settings -> Branches:

- `main`: require a pull request, 1 approval, status check **CI / check** passing, no force pushes, no deletions.
- `dev` and `uat`: require status check **CI / check**; no force pushes.

Then connect the repo to Vercel: production branch `main`; `dev` and `uat` get preview deployments with their own environment variables.

## Pushing the branches

`dev` and `uat` exist locally. Push with `git push -u origin dev uat` after you approve.

## Local checks before opening a PR

`pnpm check`
