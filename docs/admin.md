# Admin dashboard (`apps/admin`)

A separate website for the single administrator. English only, same themes and palettes as the public site. It never talks to the database:
every action is an API call (see `docs/api.md`). Run it with `pnpm dev:admin` (http://localhost:5174, the API on 8787 is reached through a
development proxy, so no CORS settings are needed locally).

## Phase 5A (built)

- **Sign in** (email and password) and "Forgot your password?" (asks the API to email a reset link; the answer never says whether the email exists).
  Wrong email and wrong password show the same message. Too many attempts show a wait message.
  - The sign-in lives in `sessionStorage` (gone when the tab closes), is discarded after **30 minutes without activity** and when the token expires,
    and any `401` from the API signs out. The refresh token is never kept. `auth/AuthProvider.tsx`, `auth/session.ts`.
  - The new-password page that the reset email links to is **not built yet** (planned for 5C).
- **Dashboard:** count per kind, what needs attention (not published, or missing a translation), recent changes. Recent changes are grouped by day (Today, Yesterday, then dates); each item is **one row** with its kind, who changed it (Dashboard, AI assistant, Restore, System), the time, a link to open it, and what happened as colored steps in order (Created, Updated, Published, Moved to Trash, ...). Ten rows are shown first, then "Show more". The grouping lives in `content/activity.ts` (tested in `activity.test.tsx`).
- **Lists** for projects, experience, education, certificates, skills, skill categories, About cards and contact links: state (Draft / Published /
  Unpublished changes), missing translations, last update, Trash (after confirming).
- **One edit form for every kind** (`content/config.ts` describes the fields; `components/Fields.tsx` draws them):
  - English and Arabic side by side (the Arabic box is right-to-left) with a note while only one language is filled in.
  - **Save draft** (visitors see nothing), **Publish** (saves first, then publishes; the server's list of problems is shown beside the fields),
    **Move to Trash** (after confirming). Leaving with unsaved changes asks first.
  - Fields the form does not show (screenshots, certificate files) are kept as they are when saving (`content/payload.ts`).
- **Settings:** name, tagline, copyright, browser title, Home intro, About story, rotating job titles. Each is edited like any other item
  (and created on first save).
- **Trash:** restore, or delete forever (after confirming; cannot be undone).

## Phase 5B (built): uploads

- **Project screenshots** (`components/ScreenshotsField.tsx`): add several at once (choose or drop), see progress, put them in order with
  "Move earlier / later", replace one (it keeps its place), open the private original (a link that stops working after 60 seconds), or remove one
  (after confirming; the image files are permanently deleted, and a published project loses it from the website right away).
  The list and order are part of the project's draft, saved with **Save draft**; visitors see the order of that list.
- **Certificates** (`components/CertificateFiles.tsx`): the picture visitors see in the preview (saved as the certificate's `uploadId`) and an optional
  **private original** (for example the PDF) that visitors never get.
- A new item must be saved once before files can be added (files belong to a saved item).
- **How a file travels** (`api/uploads.ts`): declare it to the API, send it straight to storage (progress shown), then the API checks the real file
  (type from the first bytes, size, not damaged) and makes the website copies. The browser checks type and size first with the same limits
  (images up to 10 MB, PDFs up to 15 MB, PNG/JPEG/WebP only; PDFs only as the private original), so mistakes are caught before sending.
  If sending fails, the half-made record is removed again. Files are uploaded one after another.
- Files that were uploaded but not saved into a draft stay in storage (nothing lists them yet); an "unused files" clean-up is a later task.

## Phase 5C (built)

- **History and restore** (`components/HistoryPanel.tsx`): every saved version of an item with the action, who made the change (dashboard, AI assistant,
  restore, system), the time and which fields changed. "Restore" brings a version back as a **new draft** after confirming; the published page and the
  history are never overwritten, and nothing reaches visitors until you publish.
- **Ordering:** projects, skills and skill categories have move up / down arrows in their lists (the website shows them in that order).
- **Notifications:** a bell with the unread number in the top bar (checked every minute) and a page that lists them, marks one read when opened
  and loads older ones on request. They disappear after 30 days.
- **Website errors:** the technical errors the public website reported, newest first, with "Clear all" (after confirming).
- **CV** (Settings > CV): the PDF behind every Download CV button. Press Save draft once, choose the PDF (up to 5 MB), Save draft again, then Publish. Choosing another file replaces the old one. It needs the `20261121000001_cv_upload.sql` migration (see database.md).
- **Maintenance mode** (Settings): turning it on asks first, then publishes; while on, the dashboard home shows a warning with a way to turn it off.
  The public website then shows the maintenance page (see `docs/web-shell.md`).
- **New password page** (`/reset-password`): the page the reset email links to. The recovery token is read from the link, removed from the address
  bar and kept in memory only; the new password needs at least 12 characters and is typed twice. See `docs/api.md` for the two settings the email link needs.

## Phase 6 (built): deployments

- **Deployments page:** the website versions Vercel built, per environment (Development, Testing, Production), with status (Live build, Failed,
  Building...), the commit message and time, and a marker on the version serving visitors now. "Refresh from Vercel" copies the latest versions.
  On wide screens it is a table; on narrow screens (below 768px) every version becomes its own card (version, status, date, then the Roll back button), so nothing is squeezed or cut off.
- **Rollback:** only on Production versions that built successfully (never the live one). The pop-up explains that visitors get the older website
  immediately and that content is not changed, and the button works only after the word `ROLLBACK` is typed. See `docs/api.md` for the setup that
  has to be done once (token, team and project ids, webhook). Until then the page explains that the connection is not set up.

## Phase 7 (built): AI assistant

- **AI assistant page:** the address to connect an AI application, suggestions waiting for you (what each would add or change, with the data), Approve
  as drafts / Reject, earlier decisions, and connected applications with Disconnect (after confirming).
- **Approval page** (`/authorize`): where you approve or deny a new application; it shows the name, where the browser returns, what it can and can never
  do. If you are signed out you sign in first and come back to the same request.
- The dashboard home shows how many suggestions are waiting. Full details: `docs/mcp.md`.

## Phase 8 (built): analytics

- **Analytics page:** page views over 7, 30, 90 or 365 days: totals, average per day, a bar chart (plus the same numbers as a table), top pages, referring
  sites, languages and devices. Anonymous counting only; see `docs/analytics.md`.

## Not built yet

- Live "preview as visitors see it" (needs the website's cards moved into a shared package).
- Cleaning up uploaded files that were never saved into a draft.
- A retention rule for website errors (they are kept until cleared).

## Tests

`apps/admin/src/*.test.tsx` run the whole admin against a small in-memory copy of the API (`test-utils.tsx`): sign-in, idle sign-out, lists, saving,
publishing with server errors, Trash and restore, settings, uploads, history, reordering, notifications, errors, maintenance, the new-password
page, and accessibility checks (axe).
