# Launch checklist (going live)

Nothing in this list has been done for you, and **nothing touching production is done without your explicit yes**. Each step says why it is needed. Do them in order.
"Preview" means a Vercel test deployment that is not your production address.

## 0. What is already prepared (done, tested)

The website, dashboard and API code; the database scripts (`supabase/migrations`, all 8 applied to the development database); the API as a single Vercel function
(`apps/api/vercel.json`, `pnpm --filter @portfolio/api bundle`, checked locally in Node, **not yet checked on Vercel**); browser security rules; search-engine rules (hidden everywhere
except production); a secret scanner; accessibility checks; backups (`pnpm backup`); and the rollback, maintenance and AI assistant features.

## 1. Decide (needs you)

1. **One or two Supabase projects?**
   - **Two (recommended):** one for testing (`dev` and `uat`), one for real visitors, so a test can never damage your real content. Today's project holds your real content, so the simplest way is to
     make **today's project the production one** and create a **new, empty project for testing**. Moving content between projects needs a small copy tool that is not built yet; I can build it.
   - **One:** simplest, but all environments share the same content. Drafts, History, the Trash and `pnpm backup` are your safety net.
2. **Domain names** for the website, the dashboard and the API (for example `fatima.example`, `admin.fatima.example`, `api.fatima.example`). _Why: addresses are baked into links, search-engine files and the sign-in of the AI assistant._
3. **The security advisory** (`picomatch`): ignore it with a written reason, or wait. See `docs/security.md`.

## 2. Supabase (production project)

1. Run every file in `supabase/migrations` in order in the SQL editor (a new project only). _Why: this creates the tables, locks them down and adds the clean-up functions._
2. Authentication: create the administrator user (same email as `ADMIN_EMAIL`, a long unique password), switch **"Allow new users to sign up" off**, and add the dashboard's `/reset-password` address
   to the allowed redirect list (URL Configuration). _Why: you are the only user, and the reset email needs somewhere to land._
3. Optional but recommended: set up your own email sender (SMTP). _Why: Supabase's built-in sender is limited and can fail for password-reset emails._
4. Turn on database backups appropriate to your plan.

## 3. Vercel (needs your approval: creates projects and, later, a production deployment)

Create **three projects** from the GitHub repository (the current single project is still set up for the old layout and should be left alone or removed by you later):

| Project   | Root directory | Needs                                                                                                                                                                                           |
| --------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Website   | `apps/web`     | `VITE_API_URL`, `VITE_SITE_URL`, `VITE_APP_ENV` (**production only** on the production deployment)                                                                                              |
| Dashboard | `apps/admin`   | `VITE_API_URL`                                                                                                                                                                                  |
| API       | `apps/api`     | everything in `.env.example` marked server-only: Supabase keys, `ADMIN_EMAIL`, `CORS_ORIGINS`, `API_PUBLIC_URL`, `ADMIN_APP_URL`, `PASSWORD_RESET_REDIRECT_URL`, `CRON_SECRET`, Vercel settings |

- Production branch is `main`; **`dev` and `uat` must never use production settings** (give them their own values, pointing at the testing Supabase project).
- Never put a secret in a `VITE_` setting: it would be visible to every visitor (a test enforces the naming).
- First deployment: let the **API** deploy as a **preview** first and check `https://<preview address>/api/health`, `/api/docs` and the dashboard sign-in against it.
  _Why: the API's Vercel setup was checked locally but never on Vercel._
- Add the Vercel **webhook** (Settings > Webhooks, events `deployment.*`, address `https://<api>/api/webhooks/vercel`) and copy its secret into `VERCEL_WEBHOOK_SECRET`.
- Set the Vercel **token** (`VERCEL_TOKEN`, team and project ids) for the deployments page (see `docs/setup-guide.md`).

## 4. Domains

Point the three names at the three projects in Vercel (Settings > Domains) and follow Vercel's DNS instructions. HTTPS certificates are automatic.
Then update `CORS_ORIGINS`, `API_PUBLIC_URL`, `ADMIN_APP_URL`, `VITE_SITE_URL` and the Supabase redirect list to the real addresses and redeploy.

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
