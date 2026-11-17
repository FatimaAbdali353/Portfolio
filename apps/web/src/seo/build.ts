/** Search-engine and social-media tags that are put into the page at build time (pure functions, so they can be tested). */

export const SITE_NAME = 'Fatima Hasan';
export const SITE_DESCRIPTION =
  'Portfolio of Fatima Hasan, a software developer building modern web, mobile and desktop applications that solve real-world problems.';
export const PUBLIC_PATHS = [
  '/',
  '/about',
  '/education',
  '/experience',
  '/certificates',
  '/skills',
  '/projects',
  '/contact',
] as const;

export interface SeoConfig {
  /** The website's public address, e.g. https://example.com. Needed for the sitemap, canonical and social-preview addresses. */
  siteUrl?: string | undefined;
  /** Only the production site may be found by search engines; development and testing sites are always hidden. */
  production: boolean;
  /** The API's address, so the browser can connect to it early. */
  apiUrl?: string | undefined;
}

/** A clean address without a trailing slash, or undefined when it is missing or not an http(s) address. */
export function cleanSiteUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

const escapeAttribute = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function robotsTxt(config: SeoConfig): string {
  const site = cleanSiteUrl(config.siteUrl);
  if (!config.production) return 'User-agent: *\nDisallow: /\n';
  return (
    ['User-agent: *', 'Allow: /', ...(site ? [`Sitemap: ${site}/sitemap.xml`] : [])].join('\n') +
    '\n'
  );
}

/** The list of pages for search engines. Only for the production site, and only when its address is known. */
export function sitemapXml(config: SeoConfig): string | null {
  const site = cleanSiteUrl(config.siteUrl);
  if (!config.production || !site) return null;
  const urls = PUBLIC_PATHS.map(
    (path) => `  <url><loc>${escapeAttribute(site + path)}</loc></url>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** The extra tags for the <head> of the page. */
export function headTags(config: SeoConfig): string {
  const site = cleanSiteUrl(config.siteUrl);
  const meta = (attribute: 'name' | 'property', key: string, content: string) =>
    `    <meta ${attribute}="${key}" content="${escapeAttribute(content)}" />`;
  const title = `${SITE_NAME} | Portfolio`;
  const tags = [
    meta('name', 'description', SITE_DESCRIPTION),
    meta('name', 'theme-color', '#171321'),
    '    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:title', title),
    meta('property', 'og:description', SITE_DESCRIPTION),
    meta('property', 'og:image', `${site ?? ''}/og-image.png`),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', `${SITE_NAME}, software developer`),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', title),
    meta('name', 'twitter:description', SITE_DESCRIPTION),
    meta('name', 'twitter:image', `${site ?? ''}/og-image.png`),
    ...(site
      ? [
          meta('property', 'og:url', site + '/'),
          `    <link rel="canonical" href="${escapeAttribute(site)}/" />`,
        ]
      : []),
    ...(config.production ? [] : [meta('name', 'robots', 'noindex, nofollow')]),
  ];
  const api = cleanSiteUrl(config.apiUrl);
  if (api) tags.push(`    <link rel="preconnect" href="${escapeAttribute(api)}" crossorigin />`);
  return tags.join('\n') + '\n';
}
