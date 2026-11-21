# Content pipeline (Phase 4A)

## How the website gets its content

`apps/web/src/api/client.ts` loads **published** items from `GET /api/content/:type` (drafts are never public). Each item is validated again
against the publishing rules, so one damaged record is skipped (and warned about in the console) instead of breaking a page.
TanStack Query (`api/queries.ts`) caches results for a minute and does not refetch just because the window was focused.
In development the website asks its own address for `/api` and Vite forwards it to `http://localhost:8787` (no CORS needed). In production set
`VITE_API_URL` to the API address and put the website's address in the API's `CORS_ORIGINS`.

## Languages

Every text is an `{ en, ar }` pair. `LocalizedText` shows the visitor's language; an **empty text counts as missing** and shows a small note
("This content isn't available in English yet." / "هذا المحتوى غير متوفر بالعربية بعد.") instead of silently showing the other language.
The one exception is a proper noun such as the owner's name (`fallbackToOther`). Nothing is auto-translated.

## Shared page parts

`DataState` (loading, failed with Try again, empty, or content, announced to screen readers), `Skeleton`, `LazyImage` (lazy, reserves its space,
fades in, `alt` required), `Reveal` (scroll-in animation, instant with reduced motion), `Modal` (Radix Dialog: focus trap, Esc and click-outside
close, scroll lock, labelled, close button at the end edge so it flips in Arabic). Review them on `/content-check` (development only).

## Project card

`components/ProjectCard.tsx` follows the owner's reference design: a glassy rounded card with a circular icon badge (chosen from the first
category), the title, a code-style line under it (the project's `kind`, e.g. "Personal project", plus the year; the categories when there is no
kind), a status pill (Completed / In progress / Planned, written out, never only a color), a short description (4 lines at most), technology chips with
their logos (react-icons; neutral icon when there is none), and a full-width neon "View details" button. Chips and buttons line up along the
bottom of each row. The card has no screenshot on purpose: the pictures live in the details pop-up. Technology names stay left-to-right in Arabic
so `C#` and `.NET` stay readable. The faint scanline texture is the `fx-scan` class.

## Project details and the screenshot gallery

A project can have **any number of screenshots** (the dashboard/API stores as many as you upload; the imported projects have 3 to 15).
`ProjectDetails` (a pop-up, no separate page) shows: status and kind, the **gallery**, the description, features, role, challenges, technology chips and the
a GitHub button (the only link; there is no Live Demo button since 21 November 2026; a project cannot be published without a valid GitHub link; it opens in a new tab with `noopener`).
Empty optional sections are hidden, so there are no empty headings.
`ProjectGallery`: a large picture with previous/next buttons, a "3 of 13" counter, a thumbnail strip, wrap-around at both ends, the next picture preloaded.
Keyboard: arrow keys, Home and End (arrows follow the reading direction, so Left is "forward" in Arabic); touch: swipe. The buttons use logical sides
(`start`/`end`) and their chevrons mirror in Arabic. Every picture has alt text ("Screenshot 3 of 13: Project name"). With one screenshot the controls
disappear; with none the gallery is not shown.

## Experience timeline

`/experience` is a vertical timeline, **newest first** (by start date; a role with no end date counts as the latest). Each milestone is a card in the same
style as the project cards: icon badge (by type), role, organization in the code-style line, outlined chips for the **type, dates and duration**
(computed, e.g. "Feb 2026 – May 2026" and "4 months" / "1 year and 9 months", with Arabic month names and Latin digits), then the description,
responsibilities and achievements (one bullet per line of text). The line and nodes sit at the start edge, so they flip in Arabic.

## Importing the old portfolio content

`legacy/backup.sql` holds the owner's old database. `apps/api/src/legacy-import.ts` (pure, unit-tested) turns it into new-format items and
`apps/api/scripts/import-legacy.ts` writes them:

```bash
pnpm --filter @portfolio/api import:legacy                    # dry run: shows the plan, changes nothing
pnpm --filter @portfolio/api import:legacy --apply            # creates DRAFTS and copies the screenshots into your own storage
pnpm --filter @portfolio/api import:legacy --apply --publish  # also publishes (use on the development database only)
```

Safe to run twice (existing items are skipped). Items are recorded in the history with source `system`.

**What it assumes (review these):**

- Project status is "completed"; project GitHub links are placeholders (`github.com/FatimaAbdali353`).
- Project categories are suggestions taken from the descriptions; projects have no dates (the old data has none).
- Arabic text is left empty. No education, certificates, interests, goals or fun facts existed, so none were created.
- Name, titles, intro, About text, email, LinkedIn and GitHub come from the old site's code.
- Four of the old screenshots were broken placeholder links (404) and were skipped; 61 real ones were copied.
