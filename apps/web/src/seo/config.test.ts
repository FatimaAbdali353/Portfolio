import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Rule {
  source: string;
  headers: { key: string; value: string }[];
}
const read = (file: string) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as {
    rewrites: unknown[];
    headers: Rule[];
  };
const header = (config: ReturnType<typeof read>, source: string, key: string) =>
  config.headers.find((rule) => rule.source === source)?.headers.find((h) => h.key === key)?.value;

describe('hosting settings', () => {
  const web = read('../../vercel.json');
  const admin = read('../../../admin/vercel.json');

  it('serves built files forever (their names change with their content) and everything else safely', () => {
    expect(header(web, '/assets/(.*)', 'Cache-Control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(header(web, '/(.*)', 'X-Content-Type-Options')).toBe('nosniff');
    expect(header(web, '/(.*)', 'X-Frame-Options')).toBe('DENY');
    expect(header(web, '/(.*)', 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');
  });
  it('keeps the website reachable by direct address (single-page rewrite)', () => {
    expect(web.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
    expect(admin.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]);
  });
  it('never lets the dashboard be indexed or shown in a frame, and sends no referrer', () => {
    expect(header(admin, '/(.*)', 'X-Robots-Tag')).toBe('noindex, nofollow');
    expect(header(admin, '/(.*)', 'X-Frame-Options')).toBe('DENY');
    expect(header(admin, '/(.*)', 'Referrer-Policy')).toBe('no-referrer');
  });
});
