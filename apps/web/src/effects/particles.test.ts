import { describe, expect, it } from 'vitest';
import type { Packet } from './particles';
import {
  GLYPHS,
  MAX_PACKETS,
  MAX_RIPPLES,
  MAX_SPARKS,
  RIPPLE_LIFE,
  addRipple,
  applyRipples,
  createGlyphs,
  createParticles,
  createSparks,
  glyphCount,
  maybeSpawnPacket,
  nearbyPairs,
  packetPoint,
  particleCount,
  pointerLinks,
  POINTER_RADIUS,
  rippleRadius,
  stepGlyphs,
  stepPackets,
  stepParticles,
  stepRipples,
  stepSparks,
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

describe('code symbols', () => {
  it('are few, use the developer symbols, and keep a depth between far and near', () => {
    expect(glyphCount(360, 640, true)).toBeLessThanOrEqual(6);
    expect(glyphCount(3840, 2160, false)).toBe(10);
    expect(glyphCount(200, 200, false)).toBe(4);
    const glyphs = createGlyphs(10, 1000, 800, seeded(5));
    expect(glyphs).toHaveLength(10);
    for (const g of glyphs) {
      expect(GLYPHS).toContain(g.text);
      expect(g.depth).toBeGreaterThanOrEqual(0.3);
      expect(g.depth).toBeLessThanOrEqual(1);
      expect(g.size).toBeGreaterThanOrEqual(14);
    }
  });

  it('drift, wrap around the edges and get nudged by a close mouse', () => {
    const [g] = createGlyphs(1, 500, 500, seeded());
    if (!g) throw new Error('no glyph');
    Object.assign(g, { x: 539, y: 100, vx: 1, vy: 0, spin: 0 });
    stepGlyphs([g], 500, 500, 1, null);
    expect(g.x).toBeLessThan(0);
    Object.assign(g, { x: 300, y: 300, vx: 0, vy: 0, spin: 0 });
    stepGlyphs([g], 500, 500, 1, { x: 280, y: 300 });
    expect(g.vx).toBeGreaterThan(0); // pushed away from the mouse
  });
});

describe('click shockwaves', () => {
  it('start at the click, grow, and disappear after about a second', () => {
    let ripples = addRipple([], 100, 120);
    expect(rippleRadius(ripples[0] ?? { x: 0, y: 0, age: 0 })).toBe(0);
    ripples = stepRipples(ripples, 10);
    expect(rippleRadius(ripples[0] ?? { x: 0, y: 0, age: 0 })).toBeGreaterThan(50);
    expect(stepRipples(ripples, RIPPLE_LIFE)).toEqual([]);
  });

  it('never pile up: only the newest few exist', () => {
    let ripples = addRipple([], 0, 0);
    for (let i = 1; i <= 10; i++) ripples = addRipple(ripples, i, i);
    expect(ripples).toHaveLength(MAX_RIPPLES);
    expect(ripples.at(-1)?.x).toBe(10);
  });

  it('push particles on the ring outward, and leave far-away ones alone', () => {
    const [onRing, far] = createParticles(2, 800, 800, seeded());
    if (!onRing || !far) throw new Error('no particles');
    const ripples = stepRipples(addRipple([], 400, 400), 10); // radius 80
    Object.assign(onRing, { x: 480, y: 400, vx: 0, vy: 0 });
    Object.assign(far, { x: 780, y: 400, vx: 0, vy: 0 });
    applyRipples([onRing, far], ripples, 1);
    expect(onRing.vx).toBeGreaterThan(0.3); // pushed away from the click point
    expect(far.vx).toBe(0);
  });
});

describe('sparks', () => {
  it('burst out from the click and fade away', () => {
    let sparks = createSparks(50, 60, 7, seeded());
    expect(sparks).toHaveLength(7);
    expect(sparks.every((s) => s.x === 50 && s.y === 60)).toBe(true);
    sparks = stepSparks(sparks, 5);
    expect(sparks.some((s) => s.x !== 50)).toBe(true);
    expect(stepSparks(sparks, 100)).toEqual([]);
    expect(MAX_SPARKS).toBeLessThan(40);
  });
});

describe('data packets', () => {
  const pairs: [number, number][] = [
    [0, 1],
    [1, 2],
  ];

  it('are sent along existing links, a few at a time', () => {
    const packets = maybeSpawnPacket([], pairs, 10, () => 0); // "random" = 0 always spawns
    expect(packets).toHaveLength(1);
    expect(pairs).toContainEqual([packets[0]?.a, packets[0]?.b]);
    let many: Packet[] = [];
    for (let i = 0; i < 20; i++) many = maybeSpawnPacket(many, pairs, 10, () => 0);
    expect(many).toHaveLength(MAX_PACKETS);
  });

  it('are not sent when there is no link, or by chance most of the time', () => {
    expect(maybeSpawnPacket([], [], 1, () => 0)).toEqual([]);
    expect(maybeSpawnPacket([], pairs, 1, () => 0.9)).toEqual([]);
  });

  it('travel from one particle to the other and then disappear', () => {
    const ps = createParticles(2, 500, 500, seeded());
    Object.assign(ps[0] ?? {}, { x: 0, y: 0 });
    Object.assign(ps[1] ?? {}, { x: 100, y: 0 });
    const start: Packet = { a: 0, b: 1, t: 0, speed: 0.5 };
    expect(packetPoint(start, ps)).toEqual({ x: 0, y: 0 });
    expect(packetPoint({ ...start, t: 0.5 }, ps)).toEqual({ x: 50, y: 0 });
    expect(stepPackets([start], ps, 1, 120)[0]?.t).toBeCloseTo(0.5);
    expect(stepPackets([start], ps, 3, 120)).toEqual([]); // arrived
  });

  it('are dropped if their link stretched too far apart', () => {
    const ps = createParticles(2, 500, 500, seeded());
    Object.assign(ps[0] ?? {}, { x: 0, y: 0 });
    Object.assign(ps[1] ?? {}, { x: 400, y: 0 });
    expect(stepPackets([{ a: 0, b: 1, t: 0.1, speed: 0.01 }], ps, 1, 120)).toEqual([]);
  });
});

describe('links from the mouse', () => {
  it('connect only nearby particles, stronger the closer they are', () => {
    const ps = createParticles(3, 800, 800, seeded());
    Object.assign(ps[0] ?? {}, { x: 100, y: 100 });
    Object.assign(ps[1] ?? {}, { x: 170, y: 100 });
    Object.assign(ps[2] ?? {}, { x: 700, y: 700 });
    const links = pointerLinks(ps, { x: 100, y: 100 }, 150);
    expect(links.map((l) => l.index)).toEqual([0, 1]);
    expect(links[0]?.strength).toBe(1);
    expect(links[1]?.strength).toBeCloseTo(1 - 70 / 150);
  });
});
