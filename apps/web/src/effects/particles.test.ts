import { describe, expect, it } from 'vitest';
import {
  createParticles,
  nearbyPairs,
  particleCount,
  POINTER_RADIUS,
  stepParticles,
} from './particles';

/** Predictable "random" numbers so the tests do not flicker. */
function seeded(seed = 7): () => number {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

describe('particleCount', () => {
  it('stays small: few on phones, more (but capped) on big desktop screens', () => {
    expect(particleCount(360, 640, true)).toBeGreaterThanOrEqual(16);
    expect(particleCount(360, 640, true)).toBeLessThanOrEqual(26);
    expect(particleCount(3840, 2160, false)).toBe(56);
    expect(particleCount(3840, 2160, true)).toBe(26);
    expect(particleCount(100, 100, false)).toBe(16);
  });
});

describe('particles', () => {
  it('start inside the screen and drift slowly', () => {
    const ps = createParticles(40, 800, 600, seeded());
    expect(ps).toHaveLength(40);
    for (const p of ps) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(800);
      expect(p.y).toBeLessThanOrEqual(600);
      expect(Math.hypot(p.vx, p.vy)).toBeLessThan(0.2);
    }
  });

  it('wrap around the edges instead of leaving', () => {
    const [p] = createParticles(1, 100, 100, seeded());
    if (!p) throw new Error('no particle');
    Object.assign(p, { x: 109, y: 50, vx: 1, vy: 0 });
    stepParticles([p], 100, 100, 1, null);
    expect(p.x).toBeLessThan(0); // left the right edge, reappears on the left
  });

  it('are pushed away from the mouse, only when it is close', () => {
    const [near, far] = createParticles(2, 800, 600, seeded());
    if (!near || !far) throw new Error('no particles');
    Object.assign(near, { x: 400, y: 300, vx: 0, vy: 0 });
    Object.assign(far, { x: 400 + POINTER_RADIUS + 200, y: 300, vx: 0, vy: 0 });
    stepParticles([near, far], 800, 600, 1, { x: 380, y: 300 });
    expect(near.vx).toBeGreaterThan(0.01); // pushed to the right, away from x=380
    expect(Math.abs(far.vx)).toBeLessThan(0.03); // untouched apart from tiny idle drift
  });

  it('do nothing special without a mouse (touch screens just drift)', () => {
    const ps = createParticles(5, 300, 300, seeded(3));
    const before = ps.map((p) => ({ ...p }));
    stepParticles(ps, 300, 300, 1, null);
    ps.forEach((p, i) => {
      expect(Math.hypot(p.x - (before[i]?.x ?? 0), p.y - (before[i]?.y ?? 0))).toBeLessThan(1);
    });
  });
});

describe('nearbyPairs', () => {
  it('links only particles that are close together', () => {
    const ps = createParticles(3, 1000, 1000, seeded());
    Object.assign(ps[0] ?? {}, { x: 10, y: 10 });
    Object.assign(ps[1] ?? {}, { x: 60, y: 10 });
    Object.assign(ps[2] ?? {}, { x: 900, y: 900 });
    expect(nearbyPairs(ps, 120)).toEqual([[0, 1]]);
  });
});
