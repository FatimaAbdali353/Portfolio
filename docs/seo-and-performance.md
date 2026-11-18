# Search engines, social sharing and speed

## Search engines (SEO)

- **Only the production site may be found.** `VITE_APP_ENV=production` is the single switch. Every other build (development, testing/UAT, previews) gets
  `<meta name="robots" content="noindex, nofollow">` and a `robots.txt` that says `Disallow: /`. The dashboard is never indexed (meta tag plus the
  `X-Robots-Tag` header in `apps/admin/vercel.json`).
- **Build-time tags** (`apps/web/src/seo/build.ts`, tested): description, `theme-color`, Open Graph and Twitter preview tags, icon, `canonical` and
  `og:url`, and a preconnect to the API. With `VITE_SITE_URL` set (for example `https://fatima.example`) the preview image and canonical links are
  absolute and `sitemap.xml` (the eight pages) is written next to `robots.txt`. Without it they are skipped or relative.
- **Per page:** its own title (`Page · Name | Portfolio`, in the visitor's language), its own description with the owner's name, and a canonical address
  (`PageMeta`). Home uses the owner's intro. The 404 page asks not to be indexed.
- **Structured data:** Home carries schema.org `Person` data (name, current job title, description, GitHub and LinkedIn profiles). The email address and
  phone number are never put in it.
- **Social preview:** `apps/web/public/og-image.png` (1200 x 630, the portrait with the name) and `favicon.svg`.
- Language is switched by a button, not by address, so there are no per-language addresses to declare (`hreflang`).

## Browser security rules (CSP)

Every built page of the website and the dashboard carries a Content-Security-Policy (a `<meta>` tag added at build time by `packages/utils/src/csp.ts`; not used while developing).
Scripts may only come from the page itself plus its one inline theme script (allowed by its hash, recomputed on every build); data may only go to the page itself, the API
(`VITE_API_URL`) and, for the dashboard's file uploads, Supabase storage (`https://*.supabase.co`); pictures may come from Supabase storage. Use `VITE_CSP_EXTRA_HOSTS`
(comma separated) if storage ever gets a custom domain. The built sites were loaded in a real browser (every public page, the pop-up with pictures, the language switch, all dashboard pages) with **no** violations.

## Speed

- **Pages load on demand.** Only Home is in the first download; About, Education, Experience, Certificates, Skills, Projects and Contact (and the
  animated background and custom cursor, after the first paint) are loaded separately.
  First download, compressed: **232 kB before, about 137 kB now** (about 41% less). Opening a page adds 1 to 4 kB for that page (Projects ~3.5 kB, plus the pop-up code when a card is opened).
- Hosting (`apps/web/vercel.json`): built files (`/assets/*`) are cached for a year (their names change with their content), the portrait, preview image,
  icon and CV for a day, and every page carries basic safety headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
  A full content-security policy is part of the hardening phase.
- Fonts download only the character sets a page uses (the font files are split by script), and the portrait is marked as the first image to load.
- Images the owner uploads are re-encoded to WebP at the right sizes by the API (see `docs/api.md`, Uploads).

## Settings added

`VITE_APP_ENV`, `VITE_SITE_URL` (also used for links), `VITE_ANALYTICS` (set to `off` to stop counting) in the website's build settings (Vercel).
