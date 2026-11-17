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

## Glow and hover effects

Defined once in `packages/ui/src/theme.css` (classes `fx-glow`, `fx-glow-soft`, `fx-lift`, `fx-shimmer`, `fx-accent`, `fx-field`, `fx-card`),
so they follow palette, theme and text direction.

- **Glow** is the accent color as a soft halo (two layers: main accent plus the second accent). Strong in dark mode, a gentle colored
  shadow in light mode. Its colors are the `--glow` / `--glow-2` triples; a test keeps them equal to `--primary` / `--secondary`.
- **Buttons:** primary has a glow, a subtle accent gradient, a lift on hover and a light sweep across it. Secondary, outline and ghost
  get a soft glow and lift. Disabled buttons never glow.
- **Fields** (`Input`, `Textarea`): the border warms on hover; on focus it glows next to the normal focus ring.
- **Cards** (`fx-card`): rise and glow on hover or keyboard focus.
- **Reduced motion:** movement (lift, sweep, card rise) exists only inside `prefers-reduced-motion: no-preference`; tests enforce this.
  Glow color changes still work, since they do not move.
- Button text stays readable on the gradient: contrast of the button text on both accent colors is tested.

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
