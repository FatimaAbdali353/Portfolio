# Launch checklist (going live)

Nothing in this list has been done for you, and **nothing touching production is done without your explicit yes**. Each step says why it is needed. Do them in order.
"Preview" means a Vercel test deployment that is not your production address.

## 0. What is already prepared (done, tested)

The website, dashboard and API code; the database scripts (`supabase/migrations`, all 8 applied to the development database); the API as a single Vercel function
(`apps/api/vercel.json`, `pnpm --filter @portfolio/api bundle`, checked locally in Node, **not yet checked on Vercel**); browser security rules; search-engine rules (hidden everywhere
except production); a secret scanner; accessibility checks; backups (`pnpm backup`); and the rollback, maintenance and AI assistant features.

## 1. Decisions (made on 18 November 2026)

- **One Supabase project for everything** (today's `portfolio-dev`, which holds your real content). Consequences, and how they are handled:
  - Testing sites and your own `pnpm dev` read and write the **same** content as the live site. Your safety net is drafts (nothing is public until you publish), History, the Trash and `pnpm backup`. Run `pnpm backup` before big changes.
  - Visitor counting happens **only** in builds with `VITE_APP_ENV=production`, so testing sites never pollute the live numbers (tested).
  - A separate testing project can be added later (it needs a copy tool for content and pictures, which has not been built).
  - **Check the plan:** Supabase free projects pause after about a week without activity, which would take the live site down. Pick a plan that suits a live site, or accept the risk.
- **Free `vercel.app` addresses first.** A custom domain can be added later (Vercel > project > Settings > Domains); then update the addresses listed in step 4.
- **The security advisory (`picomatch`): wait.** GitHub's audit step stays red until a fixed version exists.

## 2. Supabase (the existing project)

1. The 8 database scripts are already applied. Nothing to create.
2. Authentication > Sign In / Providers: switch **"Allow new users to sign up" off** (you are the only user), and add the dashboard's `/reset-password` address to the allowed redirect list (URL Configuration) once the dashboard address is known (step 3).
3. Optional but recommended: your own email sender (SMTP). _Why: Supabase's built-in sender is limited, and password-reset emails can fail._
4. Turn on the database backups your plan offers.

## 3. Vercel (needs your approval: creates projects, and later a production deployment)

Create **three new projects** from the GitHub repository (today's single project `portfolio` is still set up for the old layout; leave it alone, you can delete it later yourself):

| Project   | Suggested name (must be free worldwide) | Root directory | Needs                                                                                                                                                        |
| --------- | --------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Website   | `fatima-hasan`                          | `apps/web`     | `VITE_API_URL`, `VITE_SITE_URL`, `VITE_APP_ENV=production` (production deployments only)                                                                     |
| Dashboard | `fatima-hasan-admin`                    | `apps/admin`   | `VITE_API_URL`                                                                                                                                               |
| API       | `fatima-hasan-api`                      | `apps/api`     | Supabase keys, `ADMIN_EMAIL`, `CORS_ORIGINS`, `API_PUBLIC_URL`, `ADMIN_APP_URL`, `PASSWORD_RESET_REDIRECT_URL`, `CRON_SECRET`, and (after step 5) `VERCEL_*` |

- The **secret** values (Supabase service key, `CRON_SECRET`, `VERCEL_TOKEN`, `VERCEL_WEBHOOK_SECRET`) are typed by you into Vercel's settings page, never into a chat. Non-secret values can be set by Claude with your approval.
- Production branch is `main`. Testing (`dev` and `uat`) website and dashboard deployments call the **same production API** (one database); the API's `CORS_ORIGINS` must therefore list the stable testing addresses
  (the `-git-uat-` addresses Vercel gives the `uat` branch). Vercel keeps those test deployments login-protected, so only you can open them. `VITE_APP_ENV` is **not** `production` there (no counting, hidden from search engines).
- Never put a secret in a `VITE_` setting: every visitor could read it (a test enforces the naming).
- **First deployment of the API as a test deployment**, then check `https://<address>/api/health` and `/api/docs`. _Why: the API's Vercel setup was checked locally in Node but never on Vercel._

## 4. Addresses to update after the projects exist

With free addresses these look like `https://fatima-hasan.vercel.app` (website), `https://fatima-hasan-admin.vercel.app` (dashboard) and `https://fatima-hasan-api.vercel.app` (API). Set them in:
`VITE_API_URL` (website and dashboard), `VITE_SITE_URL` (website), `CORS_ORIGINS`, `API_PUBLIC_URL`, `ADMIN_APP_URL`, `PASSWORD_RESET_REDIRECT_URL` (API), and the Supabase redirect list. Then redeploy.

## 5. Check on the testing site (`uat`) before production

Open the `uat` website and dashboard and walk through: every page in both languages and both palettes; a project pop-up with pictures; the contact page; sign in to the dashboard; edit a text,
save as draft, publish; upload a screenshot; connect Claude (`docs/setup-guide.md`) and approve a suggestion; the deployments page; maintenance mode on and off; password reset (the email must arrive and the new-password page must work).
Look at the Website errors page: it should stay empty.

## 6. Production (needs your explicit yes)

1. Make sure `uat` is green in CI and you are happy with it.
2. Merge `uat` into `main` through a pull request (GitHub branch protection was left off by your choice, so **the approval is yours**: nobody else will stop a bad merge).
3. Watch the production deployments on the Deployments page; if something is wrong, roll back (`docs/operations.md`).
4. Check `robots.txt` and `sitemap.xml` on the production address, submit the sitemap in Google Search Console if you wish, and send the address to a link-preview tester (it should show the portrait card).
5. Run `pnpm backup` once everything is in place.

## 7. After launch

Read `docs/operations.md` (backups, rollback, maintenance mode, rotating secrets). Check the Analytics and Website errors pages after the first week.
Optional later: MFA for the administrator, a shared rate-limit store, custom email sender, removing `legacy/` and the old database password from history (`docs/security.md`, open items).
