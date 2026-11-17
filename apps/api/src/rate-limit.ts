import type { MiddlewareHandler } from 'hono';
import { fail } from './errors';

/**
 * Fixed-window limiter keyed by client IP. In-memory, so on serverless hosting each instance
 * counts separately: this is a best-effort brake, not a hard guarantee (see docs/api.md).
 */
export function rateLimit(name: string, max: number, windowMs: number): MiddlewareHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return async (c, next) => {
    const now = Date.now();
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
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
