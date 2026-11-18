# Setup guide: using the deployments page, the AI assistant and analytics

Everything below is for **your own computer** unless it says "going live". Secrets (tokens, passwords) go into the `.env` file in the project folder
yourself. They are never pasted into a chat, and `.env` is never uploaded (it is git-ignored).

Start the project first: `pnpm dev` (website :5173, dashboard :5174, API :8787). Sign in to the dashboard at http://localhost:5174.
After changing `.env`, stop `pnpm dev` (Ctrl+C) and start it again.

## If a page keeps spinning or says "could not reach the server"

Almost always an old copy of `pnpm dev` is still holding the ports, or a copy was **frozen**. Pressing **Ctrl+Z** does not stop `pnpm dev`: it freezes it, and a frozen
server keeps its port but answers nothing. Stop `pnpm dev` with **Ctrl+C**, never Ctrl+Z.

When it has already happened, run **`pnpm dev:stop`** (it finds every leftover website, dashboard and API server of this project, wakes frozen ones and stops them),
then start again with `pnpm dev` and check that it uses the normal addresses: website 5173, dashboard 5174, API 8787.
`pnpm dev:stop --list` only shows what it would stop. (If a terminal says `suspended`, typing `fg` and Enter brings it back.)

## 1. Deployments page (see and roll back website versions)

1. Open https://vercel.com/account/tokens, click **Create Token**, name it `portfolio-dashboard`, choose your team (**fatima353**) as the scope, and an expiry (90 days is fine).
2. Copy the token (it is shown once). Open `.env` and paste it after `VERCEL_TOKEN=` (no quotes, no spaces). `VERCEL_TEAM_ID` and `VERCEL_PROJECT_ID` are already filled in.
3. Restart `pnpm dev`. In the dashboard open **Deployments** and click **Refresh from Vercel**.
4. You will see versions for Development, Testing and Production. **Production will show "Failed"** for now: the Vercel project still points at the old website layout,
   so nothing can be rolled back yet. That is expected. Rollback becomes useful once the real website is deployed (see "Going live").

**Live updates (webhook):** this needs the API to be reachable from the internet, so it is done when the API is deployed: in the Vercel project open
**Settings > Webhooks**, add `https://<your api address>/api/webhooks/vercel`, tick the `deployment.*` events, copy the **secret** Vercel shows, and paste it in the API's
settings as `VERCEL_WEBHOOK_SECRET`.

## 2. Connect an AI assistant (Claude)

The assistant can read your content and suggest changes; nothing happens until you approve it on the dashboard's **AI assistant** page, and approved changes only
become drafts. See `docs/mcp.md` for what it can and cannot do.

**With Claude Code (on this computer):**

1. Keep `pnpm dev` running (the API and the dashboard must both be on).
2. In a normal terminal (not inside Claude) run:
   `claude mcp add --transport http portfolio http://localhost:8787/mcp`
3. Start Claude Code, type `/mcp`, choose **portfolio** and **Authenticate**. Your browser opens the dashboard's approval page (sign in if asked).
   Check the name, then press **Approve**.
4. Ask it, for example: "Use the portfolio tools to list my projects and suggest a better short description for the first one."
5. Open **AI assistant** in the dashboard: the suggestion waits there. **Approve as drafts** saves it as a draft; open the item and publish it yourself when you like it.
   You can **Disconnect** the assistant on the same page at any time.

**With claude.ai or Claude Desktop connectors:** these need an address reachable from the internet (`https://<your api address>/mcp`), so connect them after the API
is deployed. Set `API_PUBLIC_URL` (the API's public address) and `ADMIN_APP_URL` (the dashboard's public address) in the API's settings first.

**To try it without any AI app:** `npx @modelcontextprotocol/inspector`, choose "Streamable HTTP", use `http://localhost:8787/mcp`, and press Connect.

## 3. Analytics

- Nothing is counted while developing (by design), so the **Analytics** page shows zeros on your computer.
- It starts counting when the website is live. Visitors who send "Do Not Track" are not counted. See `docs/analytics.md`.
- The database part is already in place (`oauth_mcp` and `analytics` scripts were applied to the development database).

## 4. Going live (needs your decisions and approval, nothing here has been done)

This is the launch checklist that Phase 9 will walk through, step by step, asking before anything touches production:

1. **Decide the data setup:** one Supabase project for everything, or a separate production project (recommended, so testing never touches real content). Production would need
   the migrations in `supabase/migrations` applied and the admin user created.
2. **Create three Vercel projects** from this repository: website (`apps/web`), dashboard (`apps/admin`) and API (`apps/api`), each with its own environment variables.
   Today's single Vercel project is still set up for the old layout, which is why its builds fail.
3. **Choose your domain names** (website, dashboard, API) and point them at Vercel.
4. **Set the settings** from `.env.example` in each project (never put secrets in the website's `VITE_` settings). For the website's production build only:
   `VITE_APP_ENV=production` and `VITE_SITE_URL=https://your-domain` (this is what lets search engines in and creates the sitemap).
5. **Supabase:** add the dashboard's `/reset-password` address to the allowed redirect list, switch "Allow new users to sign up" off, and (if your plan offers it) turn on leaked-password protection.
6. **Vercel webhook and token** as in section 1, and the daily clean-up (cron) with `CRON_SECRET`.
7. **Merge `uat` into `main`** (production) only after you have looked at the testing site and said yes.
