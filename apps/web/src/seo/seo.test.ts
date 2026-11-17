import { describe, expect, it } from 'vitest';
import { PUBLIC_PATHS, cleanSiteUrl, headTags, robotsTxt, sitemapXml } from './build';

const production = { production: true, siteUrl: 'https://fatima.example' };
const hidden = { production: false, siteUrl: 'https://uat.fatima.example' };

describe('robots.txt', () => {
  it('lets search engines in only on the production site, and points to the sitemap', () => {
    expect(robotsTxt(production)).toBe(
      'User-agent: *\nAllow: /\nSitemap: https://fatima.example/sitemap.xml\n',
    );
    expect(robotsTxt({ production: true })).toBe('User-agent: *\nAllow: /\n');
  });
  it('keeps every other environment out of search engines', () => {
    expect(robotsTxt(hidden)).toBe('User-agent: *\nDisallow: /\n');
    expect(robotsTxt({ production: false })).toBe('User-agent: *\nDisallow: /\n');
  });
});

describe('sitemap.xml', () => {
  it('lists the eight public pages with full addresses, for production only', () => {
    const xml = sitemapXml(production) ?? '';
    for (const path of PUBLIC_PATHS)
      expect(xml).toContain(`<loc>https://fatima.example${path}</loc>`);
    expect(xml.match(/<url>/g)).toHaveLength(8);
    expect(xml.startsWith('<?xml')).toBe(true);
  });
  it('is not made without a production address', () => {
    expect(sitemapXml(hidden)).toBeNull();
    expect(sitemapXml({ production: true })).toBeNull();
    expect(sitemapXml({ production: true, siteUrl: 'javascript:alert(1)' })).toBeNull();
  });
});

describe('page tags', () => {
  it('adds a description, social previews, an icon and the canonical address', () => {
    const tags = headTags(production);
    expect(tags).toContain('name="description"');
    expect(tags).toContain('property="og:image" content="https://fatima.example/og-image.png"');
    expect(tags).toContain('name="twitter:card" content="summary_large_image"');
    expect(tags).toContain('<link rel="canonical" href="https://fatima.example/" />');
    expect(tags).toContain('href="/favicon.svg"');
    expect(tags).not.toContain('noindex');
  });
  it('hides development and testing sites from search engines', () => {
    expect(headTags(hidden)).toContain('name="robots" content="noindex, nofollow"');
    expect(headTags({ production: false })).toContain('noindex');
  });
  it('still works when the public address is not known yet (no canonical, relative image)', () => {
    const tags = headTags({ production: true });
    expect(tags).not.toContain('canonical');
    expect(tags).toContain('content="/og-image.png"');
  });
  it('connects to the API early, and writes safe HTML', () => {
    expect(headTags({ production: true, apiUrl: 'https://api.fatima.example/x/y' })).toContain(
      '<link rel="preconnect" href="https://api.fatima.example" crossorigin />',
    );
    expect(headTags({ production: true, siteUrl: 'https://a.example"><script>' })).not.toContain(
      '<script>',
    );
  });
});

describe('cleanSiteUrl', () => {
  it('keeps only the origin of an http(s) address', () => {
    expect(cleanSiteUrl('https://x.example/path/?q=1')).toBe('https://x.example');
    expect(cleanSiteUrl('http://localhost:5173/')).toBe('http://localhost:5173');
    expect(cleanSiteUrl('ftp://x.example')).toBeUndefined();
    expect(cleanSiteUrl('nonsense')).toBeUndefined();
    expect(cleanSiteUrl(undefined)).toBeUndefined();
  });
});
