import type { MiddlewareHandler } from 'hono';
import type { Context } from 'hono';
import { fail } from './errors';

/**
 * The caller's address. On Vercel the platform sets `x-vercel-forwarded-for` (and `x-real-ip`) itself, so a caller cannot choose them;
 * the first `x-forwarded-for` entry is only the fallback for other hosts (and local development).
 */
export function clientAddress(c: Context): string {
  const trusted = c.req.header('x-vercel-forwarded-for') ?? c.req.header('x-real-ip');
  return (
    trusted?.split(',')[0]?.trim() ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/**
 * Fixed-window limiter keyed by client IP. In-memory, so on serverless hosting each instance
 * counts separately: this is a best-effort brake, not a hard guarantee (see docs/api.md).
 */
export function rateLimit(name: string, max: number, windowMs: number): MiddlewareHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return async (c, next) => {
    const now = Date.now();
    const ip = clientAddress(c);
    const key = `${name}:${ip}`;
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    } else if (++entry.count > max) {
      c.header('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return fail(c, 429, 'rate_limited', 'Too many requests. Please wait and try again.');
    }
    await next();
  };
}
