import { describe, expect, it } from 'vitest';
import { buildCsp, cspMetaTag, inlineScriptHashes, withCsp } from './csp';

describe('buildCsp', () => {
  it('allows only the page itself by default, with no objects, media or outside forms', () => {
    const csp = buildCsp();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("font-src 'self' data:");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    expect(csp).not.toContain('upgrade-insecure-requests');
  });
  it('lets the page talk to its API and show pictures from storage, nowhere else', () => {
    const csp = buildCsp({
      apiUrl: 'https://api.example.com/some/path',
      imageHosts: ['https://*.supabase.co'],
      connectHosts: ['https://*.supabase.co'],
    });
    expect(csp).toContain("connect-src 'self' https://api.example.com https://*.supabase.co");
    expect(csp).toContain("img-src 'self' data: https://*.supabase.co");
  });
  it('accepts only well-formed hashes and addresses, so nothing can be smuggled into the policy', () => {
    const csp = buildCsp({
      scriptHashes: ['sha256-abc+/=', "sha256-x'; script-src *", 'sha1-bad'],
      imageHosts: [
        'https://ok.example',
        'https://x.example; script-src *',
        'javascript:alert(1)',
        '*',
      ],
      apiUrl: 'ftp://nope',
    });
    expect(csp).toContain("script-src 'self' 'sha256-abc+/='");
    expect(csp).not.toContain('script-src *');
    expect(csp).toContain('https://ok.example');
    expect(csp).not.toContain('javascript:');
    expect(csp).not.toContain('ftp:');
    expect(csp).toMatch(/connect-src 'self'(;|$)/);
  });
  it('can ask the browser to upgrade to https', () => {
    expect(buildCsp({ upgradeInsecure: true })).toContain('upgrade-insecure-requests');
  });
});

describe('inline scripts', () => {
  const html = `<html><head><meta charset="UTF-8" />
<script>(function(){var a=1})();</script>
<script type="module" src="/assets/app.js"></script>
<script type="application/ld+json">{"@type":"Person"}</script>
<script src="/x.js"></script>
<script>   </script></head></html>`;
  it('hashes only real inline scripts', () => {
    const hashes = inlineScriptHashes(html);
    expect(hashes).toHaveLength(1);
    expect(hashes[0]).toMatch(/^sha256-[A-Za-z0-9+/]+=*$/);
  });
  it('puts the policy right after the character set, with the inline script allowed', () => {
    const out = withCsp(html, { apiUrl: 'https://api.example.com' });
    const policyAt = out.indexOf('Content-Security-Policy');
    expect(policyAt).toBeGreaterThan(out.indexOf('<meta charset'));
    expect(policyAt).toBeLessThan(out.indexOf('<script>'));
    expect(out).toContain(`'${inlineScriptHashes(html)[0] ?? ''}'`);
  });
  it('escapes the policy inside the tag', () => {
    expect(cspMetaTag('a "b" & c')).toBe(
      '<meta http-equiv="Content-Security-Policy" content="a &quot;b&quot; &amp; c" />',
    );
  });
});
