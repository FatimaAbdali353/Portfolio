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
- **Dashboard:** count per kind, what needs attention (not published, or missing a translation), recent changes.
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

## Not built yet

- 5B: uploading and ordering project screenshots and certificate images/PDFs (the API is ready, see "Uploads" in `docs/api.md`).
- 5C: history and restore, notifications, error list, maintenance switch (and the public maintenance page), the new-password page.
- The API has no endpoint to **reorder** items yet (Skills/Projects follow the order they were created in on the website); to be added.
- Live "preview as visitors see it" (needs the website's cards moved into a shared package).

## Tests

`apps/admin/src/*.test.tsx` run the whole admin against a small in-memory copy of the API (`test-utils.tsx`): sign-in, idle sign-out, lists, saving,
publishing with server errors, Trash and restore, settings, accessibility checks (axe).
