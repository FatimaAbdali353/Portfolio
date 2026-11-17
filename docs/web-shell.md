# Website shell (Phase 3B)

`apps/web` is a React Router app with the eight public pages as separate routes:
`/`, `/about`, `/education`, `/experience`, `/certificates`, `/skills`, `/projects`, `/contact`. The pages are placeholders until Phase 4.
Every page has its own browser title: `Your Name | Portfolio` on Home and `Page · Your Name | Portfolio` elsewhere (name is a placeholder
in `src/site.ts`, to be made editable from the dashboard).

## Direct links and refresh

`apps/web/vercel.json` rewrites every address to `index.html`, so refreshing `/projects` loads that page instead of a hosting 404
(a test checks the config). Unknown addresses show the friendly 404 page (marked `noindex`).

## Navigation

- **Desktop (width 1024 and up):** a floating vertical pill at the _start_ edge (left in English, right in Arabic) with icons, tooltips,
  a neon circle that glides to the current page, and the theme, palette and language controls.
- **Phones and tablets:** a floating rounded bar at the bottom (all eight pages; scrolls sideways only on very narrow screens) and a small
  settings pill in the top corner. Back to Top sits above the bar, so they never overlap.
- Every icon has a text name for screen readers, the current page is marked `aria-current="page"`, and the first thing keyboard users reach
  is "Skip to main content". After a page change the page scrolls to the top and focus moves to the new page.

## Motion and effects

- **Page transitions:** fade and slide. With reduced motion, pages simply swap.
- **Particle background:** a small canvas of floating particles joined by faint lines, in the current palette. Few particles (more on large
  screens, capped), reacts to the mouse on desktop, drifts on touch screens, pauses when the tab is hidden, and draws one still frame with
  reduced motion.
- **Custom cursor:** dot plus trailing ring that grows over clickable things. Only for a mouse that can hover; never on touch screens. With
  reduced motion it stays visible but does not trail or animate (the ring sticks to the mouse). It cannot receive pointer events, so it
  cannot block clicks, selection or keyboard use. Text fields keep the normal text cursor.
  The normal arrow is hidden only after the custom cursor has actually appeared (first mouse movement), so a visitor can never be left with
  no cursor. It is anchored to the physical top-left corner (`left: 0`), not a "start" inset: mouse positions must not flip with text
  direction (a past bug put it off-screen in Arabic; a test guards it). The style guide page has a "Cursor check" box that shows what the
  browser reports.

## Error pages

- **404:** animated illustration (a "404" with a glitching copy and a broken network), friendly message, Home button; English and Arabic.
- **Unexpected error:** an error boundary shows an illustration (a plug and socket pulled apart), a message, Retry and Home. It clears itself
  when you go to another page. The error is reported to `POST /api/errors` (technical details only: message, stack, page path with the query
  string removed; same error on the same page is sent once per 30 seconds). Nothing about the visitor is stored.
- **Review pages (development only, or with `VITE_ENABLE_STYLEGUIDE=true`):** `/styleguide` and `/crash-test` (throws on purpose).

## Not built yet

The maintenance page (needs the maintenance switch from the dashboard), the real page content, SEO metadata beyond titles, and the
loading placeholder for direct page loads.
