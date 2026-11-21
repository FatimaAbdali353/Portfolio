# Website shell (Phase 3B)

`apps/web` is a React Router app with the eight public pages as separate routes:
`/`, `/about`, `/education`, `/experience`, `/certificates`, `/skills`, `/projects`, `/contact`. The pages are placeholders until Phase 4.
Every page has its own browser title: `Fatima Hasan | Portfolio` on Home and `Page · Fatima Hasan | Portfolio` elsewhere. The name comes from the published `display_name` setting (the built-in name is used until it loads).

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
- **Living background** (`effects/ParticleBackground.tsx`, logic in `effects/particles.ts`), always in the current palette and theme:
  small floating particles joined by faint lines; **data packets** (bright dots) travelling along those lines; faint **code symbols**
  (`{ }`, `</>`, `01`, `#`, `=>`, ...) at different depths that shift slightly with the mouse; **the mouse joins the network** (lines to nearby
  particles) and carries a soft spotlight; a **click or tap sends a shockwave ring** that pushes particles away, with a few sparks
  (touch screens get the shockwave too). Particle counts are small and capped (more on large screens), packets, shockwaves and sparks are
  capped too, and there are no expensive blur effects: measured 60 fps with everything running. It pauses when the tab is hidden. With reduced
  motion it draws one still picture (particles, lines and symbols) and ignores the mouse. Colors are read from `<html>` and a MutationObserver
  repaints the moment the palette or theme attribute changes.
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

SEO metadata beyond titles and the loading placeholder for direct page loads.

## Home page and Projects page

- **Home:** the name (gradient, fades and slides in), the rotating job titles (`hero_titles`, one every 2.8 seconds), the intro (`hero_intro`),
  the buttons "View projects" and "Contact me", and the cut-out portrait (`apps/web/public/portrait.webp`) blended into the background with
  a soft mask and a two-color glow. The portrait moves to the other side in Arabic. With reduced motion nothing slides or rotates (the first
  title stays), and screen readers hear the full list of titles once. Titles and intro with no text in the visitor's language are left out or
  replaced by the "not available" note, and the name falls back to the other language because it is a proper noun.
- **Portrait:** the cut-out was made on this computer with Apple's Vision framework, so the photo was not sent to any online service.
  The original photo is not stored in the project.
- **Projects:** category chips (one at a time, or All), a sort menu (Featured first, Newest first, Oldest first; projects without a date go last),
  and "Load more" in steps of six. The chosen chip is marked with `aria-pressed`; "Showing X of Y projects" is announced; after "Load more" focus
  moves to the first new card. Changing the filter or the sort starts again from the first six.

## About page

- The story (`about_story`, paragraphs split at blank lines), a **Download CV** button (**to change the CV, upload a PDF in the dashboard under Settings > CV and publish it**; no release is needed. Until one is published, the built-in `apps/web/public/Fatima_Hasan_CV.pdf` is offered. The same file is offered on the Contact page. A published CV is served from public storage with the download name `Fatima_Hasan_CV.pdf`), and up to four info cards (`about_card`: technologies, interests, goals, fun
  facts) shown in that fixed order. A card that is not published simply does not appear, and there is no empty area or "Nothing here yet."
  The cards' own text comes from the owner, so there is no built-in wording for them.

## Arabic

- **Content** (names, intro, titles, story, projects, experience, skill categories, contact labels) is stored with both languages. The Arabic text was
  added to the development database on 17 November 2026 and should be reviewed by the owner (names of projects stay in Latin script as product
  names; job titles use the feminine form). Anything without Arabic still shows the single "not available in Arabic yet" note, never English.
- **Built-in words** (buttons, labels, the "Portfolio" word in the browser tab, category names such as Web / Mobile / Desktop / Software) come from
  the dictionary in `apps/web/src/i18n`. Categories not in the dictionary are shown exactly as the owner wrote them.
- Text in the code font gets odd word gaps in Arabic, so Arabic uses the body font there (`:lang(ar) .font-mono`), except Latin-only items such as technology names.

## Education, Certificates, Skills, Contact and the footer

- **Education:** a timeline like Experience (shared `Timeline` and `Bullets` components): qualification, institution, dates, duration, description,
  achievements and activities. Empty until education is added.
- **Certificates:** a gallery, newest first. A card opens a preview pop-up with the large picture, issuer, date, credential ID, and a **Verify** button
  only when the owner gave a verification link. There is no download of the original file. Empty until certificates are added.
- **Skills:** a category list at the start edge (All or one category) and a grid of logos grouped by category. No percentages or levels. Categories
  with no skills are hidden. Skill names stay left-to-right.
  **Logos:** each skill's `icon` name is looked up in `apps/web/src/components/techIcons.ts`; a name it does not know shows a plain code symbol. The same names (`TECH_ICON_KEYS` in `packages/types`) are what the dashboard offers in the logo list, and a test (`apps/web/src/techIcons.test.ts`) fails if a listed name has no picture. **To add a technology:** add its name to `TECH_ICON_KEYS` and a picture to `techIcons.ts` (use a brand logo from `react-icons` when one exists, otherwise a clear symbol from `lucide-react`).
- **Contact:** one icon card per channel in a fixed order (email, LinkedIn, GitHub, phone). GitHub and LinkedIn open in a new tab with
  `rel="noopener noreferrer"`. The phone number is not in the page until "Show phone number" is used, then it becomes a `tel:` link.
  Under the channels there is a full-width **Download CV** card (always shown, even when the channels cannot load); it downloads `Fatima_Hasan_CV.pdf` (`apps/web/src/cv.ts` picks the published CV, or the built-in one).
- **Footer:** "(c) year name. All rights reserved." from the `copyright_name` and `copyright_year` settings, with built-in fallbacks.

## Maintenance page

When the published `maintenance` setting has `enabled: true`, `AppShell` shows `MaintenancePage` instead of every page: a card with the owner's message
(only if it exists in the visitor's language, otherwise a built-in friendly message; never the other language), no menu and no footer, the theme,
palette and language controls, and `<meta name="robots" content="noindex">`. If the settings cannot be loaded the normal website is shown (a failed
load never hides the site). The dashboard and the API are not affected. (A single-page site cannot send a real 503 status; that would need a
hosting-level switch.)
