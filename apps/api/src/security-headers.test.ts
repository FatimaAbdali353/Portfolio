import { describe, expect, it } from 'vitest';
import { setup } from './test-helpers';

describe('security headers', () => {
  it('stops every data answer from loading or running anything and from being framed', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/health', undefined, null);
    const csp = res.headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
    expect(res.headers.get('strict-transport-security')).toContain('max-age=');
    expect(res.headers.get('permissions-policy')).toContain('camera=()');
  });

  it('applies to errors, not found answers and the AI assistant endpoints too', async () => {
    const { call, app } = setup();
    for (const res of [
      await call('GET', '/api/nope', undefined, null),
      await call('GET', '/api/drafts', undefined, null),
      await app.request('/.well-known/oauth-authorization-server'),
      await app.request('/mcp', { method: 'POST' }),
    ]) {
      expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
    }
  });

  it('leaves the documentation page able to load its viewer', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/docs', undefined, null);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-security-policy')).toBeNull();
  });

  it('keeps the strict policy when the API is called from another website that is allowed', async () => {
    const { call } = setup();
    const res = await call('GET', '/api/health', undefined, null, {
      Origin: 'http://localhost:5174',
    });
    expect(res.headers.get('access-control-allow-origin')).toBe('http://localhost:5174');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
  });
});
