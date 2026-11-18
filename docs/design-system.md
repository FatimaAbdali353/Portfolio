# Design system (Phase 3A)

Shared by the website and the admin through `packages/ui`.

## Themes and palettes

Two palettes (`purple-pink`, `amber-orange`) times two themes (`light`, `dark`) = four combinations. Colors are CSS variables in
`packages/ui/src/theme.css`, selected by `data-theme` and `data-palette` on `<html>`. The same attributes work on any element,
so previews can nest them (see the style guide page).

Use the semantic Tailwind colors, never raw hex values: `bg-background`, `bg-surface`, `text-foreground`, `text-muted`,
`bg-primary` / `text-primary-foreground`, `text-secondary`, `ring-ring`, `border-border`, `border-border-strong`.

`packages/ui/src/theme.test.ts` checks every combination against WCAG 2.2 AA: text at least 4.5:1, focus ring and control borders
at least 3:1. Changing a color that breaks this fails the tests.

## Neon-outline effects

Defined once in `packages/ui/src/theme.css` (classes `fx-neon`, `fx-neon-2`, `fx-lit`, `fx-lift`, `fx-field`, `fx-card`), so they follow
palette, theme and text direction. The look: a thin bright accent border, accent-colored code-style (monospace) text on a dark tinted body,
a tight glow hugging the edge, a faint inner glow and a subtle scanline texture.

- **Buttons:** `primary` glows in the main accent; `outline` uses the palette's second accent; `secondary` is a neutral outline that turns
  neon on hover; `ghost` is plain until pointed at. Hover brightens the glow and lifts the button, and the neon edge slowly "breathes".
  Disabled buttons never glow.
  **Sizes have a minimum height, not a fixed one** (`min-h-9/11/12`): one line looks the same as before, but a label that has to wrap grows the button instead of spilling out of it (`button.test.ts`). Labels that must stay on one line, such as "Roll back to this" and the top bar's "Sign out", also say `whitespace-nowrap`; on a phone the top bar shows only the Sign out icon (its name stays for screen readers).
- **Fields** (`Input`, `Textarea`): the border warms on hover; on focus it glows tightly next to the normal focus ring.
- **Cards** (`fx-card`): the edge lights up and the card rises on hover or keyboard focus.
- **Strength:** the glow is strong in dark mode and gentle in light mode (`--glow-a`). The accent tint behind button text is lighter in
  light mode (`--tint`).
- **Reduced motion:** movement (lift, card rise, breathing) exists only inside `prefers-reduced-motion: no-preference`; tests enforce this.
- **Readability:** accent text on its own tint (rest and hover, on background and surface, in all four combinations) is tested for 4.5:1.
  The glow colors are the accent colors as R G B triples; a test keeps them equal to `--primary` / `--secondary`.

## Both palette colors, everywhere

A palette is TWO colors (purple + pink, amber + orange), and the styles use both so it never reads as a single color:

- **Neon buttons and card edges** have a 2px gradient border from the first to the second color (the outline button leads with the second), a glow that
  carries both colors, and cards light their gradient edge on hover (`.fx-neon::before`, `.fx-card::before`; the second accent is `--fx-2`).
- **Page titles** (`.fx-title`) are a gradient across the words (the box shrinks to the text so the second color is really reached; plain text in
  Windows high-contrast mode). **Icon rings** (`.fx-ring`) and **bullets** (`.fx-dot`) are gradients too, and the timeline line fades from the first
  color into the second.
- **Background:** the data packets are the second color, the code symbols alternate between the two, and the network lines are the second color.
  `theme.test.ts` guards these rules. Text sizes were reduced a notch (card titles 18px, body text 15px, buttons 14px).

## Fonts

Sora (headings), Inter (body), JetBrains Mono (code), IBM Plex Sans Arabic (Arabic). Bundled with the site through `@fontsource`,
not loaded from Google. The Arabic font replaces the Latin ones whenever the page language is Arabic.

## Arabic and right-to-left

English is LTR and Arabic is RTL; `<html lang dir>` follows the chosen language. **Use logical Tailwind classes only**
(`ms-4`, `pe-2`, `text-start`, `start-0`, `rounded-s-lg`). Physical ones (`ml-4`, `text-left`, `left-0`) do not flip, and
`tests/rtl-guard.test.ts` fails if they appear. Code samples set `dir="ltr"` so they stay readable.

## Remembered preferences

Theme (system/light/dark), palette and language are saved in `localStorage` under `portfolio:prefs`.

- Saved **only when the visitor changes something**, never on page load or when the system theme changes. Saving on every render
  could overwrite a newer choice made in another window. Regression tests cover this.
- Other open tabs follow changes through the `storage` event.
- A small script inlined in `index.html` applies the saved choice before the first paint (no flash of the wrong theme). It is the
  `NO_FLASH_SCRIPT` constant; a test checks both `index.html` files contain it exactly (keep the `prettier-ignore` comment).
- The admin is English only: `<PreferencesProvider lockLocale="en">` shares theme and palette but ignores language.
- Storage can be blocked (private windows). Every access is guarded, and the page works without it.
- The public site and the admin are separate web addresses, so they cannot share saved settings until both live under one custom
  domain. Until then each remembers its own.

## Interface text

`apps/web/src/i18n/en.ts` and `ar.ts`. The compiler requires Arabic to have every English key. The Arabic strings are a first draft
for the owner to review; page content itself is written by the owner in the dashboard.

## Accessibility baseline

Skip link, visible focus ring everywhere, buttons named by the action they perform (the theme button says "Switch to light mode"
while dark), selection shown by `aria-pressed` and a ring (never color alone), and an automated axe scan of the style guide.
`prefers-reduced-motion` is honored globally in CSS and available to code via `usePrefersReducedMotion`.

## Review page

`apps/web` currently renders the **style guide** (every color, font and control in all four combinations, in both languages).
`pnpm dev:web`, then open http://localhost:5173. It is replaced by the router and real pages in Phase 3B.

## Status colors, pop-up frame, orange palette

- **Status pill** (`.status-pill`, `StatusBadge`): Completed is green, In progress is blue, Planned is amber/brown (tokens `--status-done`, `--status-progress`, `--status-planned`, defined per theme). A dot, border and soft tint carry the color, the word is always written, and `theme.test.ts` checks 4.5:1 contrast on the tint in all four combinations. In Windows high-contrast mode it falls back to plain text and border.
- **Pop-up frame:** the pop-up's gradient edge belongs to the outer frame, and only the inner box (`data-modal-scroll`) scrolls. Before, the edge scrolled with the content and showed up as a line in the middle of the pop-up.
- **Orange palette:** the second accent is now a clearly redder coral (dark `#ff8066`, light `#b8341a`) so gradients run gold to coral. A test requires the two accents to be a minimum hue apart.
