export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}
export interface Pointer {
  x: number;
  y: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** More particles on bigger screens, but always few: this runs behind every page. */
export function particleCount(width: number, height: number, coarsePointer: boolean): number {
  return clamp(Math.round((width * height) / 22000), 16, coarsePointer ? 26 : 56);
}

export function createParticles(
  count: number,
  width: number,
  height: number,
  rand: () => number = Math.random,
): Particle[] {
  return Array.from({ length: count }, () => ({
    x: rand() * width,
    y: rand() * height,
    vx: (rand() - 0.5) * 0.25,
    vy: (rand() - 0.5) * 0.25,
    r: 1 + rand() * 1.8,
  }));
}

export const POINTER_RADIUS = 130;

/**
 * Moves every particle one step. Particles drift slowly and wrap around the edges; with a mouse they are
 * gently pushed away. `dt` is in 60fps frames, so motion speed does not depend on the display's refresh rate.
 */
export function stepParticles(
  particles: Particle[],
  width: number,
  height: number,
  dt: number,
  pointer: Pointer | null,
): void {
  for (const p of particles) {
    if (pointer) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < POINTER_RADIUS) {
        const push = ((POINTER_RADIUS - distance) / POINTER_RADIUS) * 0.05 * dt;
        p.vx += (dx / distance) * push;
        p.vy += (dy / distance) * push;
      }
    }
    // Ease back toward a calm drift speed.
    p.vx *= 0.985;
    p.vy *= 0.985;
    if (Math.hypot(p.vx, p.vy) < 0.04) {
      p.vx += (Math.random() - 0.5) * 0.02;
      p.vy += (Math.random() - 0.5) * 0.02;
    }
    p.x += p.vx * dt * 2;
    p.y += p.vy * dt * 2;
    if (p.x < -10) p.x = width + 10;
    else if (p.x > width + 10) p.x = -10;
    if (p.y < -10) p.y = height + 10;
    else if (p.y > height + 10) p.y = -10;
  }
}

/** Pairs close enough to draw a faint "network" line between. */
export function nearbyPairs(particles: Particle[], maxDistance: number): [number, number][] {
  const pairs: [number, number][] = [];
  for (let i = 0; i < particles.length; i++) {
    for (let j = i + 1; j < particles.length; j++) {
      const a = particles[i];
      const b = particles[j];
      if (a && b && Math.hypot(a.x - b.x, a.y - b.y) < maxDistance) pairs.push([i, j]);
    }
  }
  return pairs;
}

/* ---- Interactive extras: code symbols, click shockwaves, sparks, data packets, cursor links ---- */

export const GLYPHS = ['{ }', '</>', '01', '#', '=>', '[ ]', '( )', '&&'] as const;

export interface Glyph {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  size: number;
  rotation: number;
  spin: number;
  /** 0.3 (far, moves little) to 1 (near, moves more): gives the glyphs a feeling of depth. */
  depth: number;
}

export const glyphCount = (width: number, height: number, coarsePointer: boolean): number =>
  clamp(Math.round((width * height) / 150000), 4, coarsePointer ? 6 : 10);

export function createGlyphs(
  count: number,
  width: number,
  height: number,
  rand: () => number = Math.random,
): Glyph[] {
  return Array.from({ length: count }, (_, i) => ({
    x: rand() * width,
    y: rand() * height,
    vx: (rand() - 0.5) * 0.18,
    vy: (rand() - 0.5) * 0.18,
    text: GLYPHS[(i + Math.floor(rand() * GLYPHS.length)) % GLYPHS.length] ?? '#',
    size: 14 + rand() * 12,
    rotation: (rand() - 0.5) * 0.6,
    spin: (rand() - 0.5) * 0.002,
    depth: 0.3 + rand() * 0.7,
  }));
}

/** Slow drift and spin; a nearby mouse nudges symbols away a little. */
export function stepGlyphs(
  glyphs: Glyph[],
  width: number,
  height: number,
  dt: number,
  pointer: Pointer | null,
): void {
  for (const g of glyphs) {
    if (pointer) {
      const dx = g.x - pointer.x;
      const dy = g.y - pointer.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0 && distance < 160) {
        const push = ((160 - distance) / 160) * 0.03 * dt;
        g.vx += (dx / distance) * push;
        g.vy += (dy / distance) * push;
        g.spin += (dx > 0 ? 1 : -1) * 0.00006 * dt;
      }
    }
    g.vx *= 0.99;
    g.vy *= 0.99;
    g.spin *= 0.995;
    g.x += g.vx * dt * 2;
    g.y += g.vy * dt * 2;
    g.rotation += g.spin * dt;
    const margin = 40;
    if (g.x < -margin) g.x = width + margin;
    else if (g.x > width + margin) g.x = -margin;
    if (g.y < -margin) g.y = height + margin;
    else if (g.y > height + margin) g.y = -margin;
  }
}

export interface Ripple {
  x: number;
  y: number;
  age: number;
}
export const RIPPLE_LIFE = 55; // frames, about 0.9 seconds
export const RIPPLE_SPEED = 8; // pixels per frame
export const RIPPLE_BAND = 46; // thickness of the ring that pushes particles
export const MAX_RIPPLES = 4;

export const rippleRadius = (ripple: Ripple): number => ripple.age * RIPPLE_SPEED;

export function addRipple(ripples: Ripple[], x: number, y: number): Ripple[] {
  return [...ripples, { x, y, age: 0 }].slice(-MAX_RIPPLES);
}

export function stepRipples(ripples: Ripple[], dt: number): Ripple[] {
  return ripples.map((r) => ({ ...r, age: r.age + dt })).filter((r) => r.age < RIPPLE_LIFE);
}

/** The expanding ring shoves particles it passes over outward, fading as the ring ages. */
export function applyRipples(particles: Particle[], ripples: Ripple[], dt: number): void {
  for (const ripple of ripples) {
    const radius = rippleRadius(ripple);
    const fade = 1 - ripple.age / RIPPLE_LIFE;
    for (const p of particles) {
      const dx = p.x - ripple.x;
      const dy = p.y - ripple.y;
      const distance = Math.hypot(dx, dy);
      const offRing = Math.abs(distance - radius);
      if (distance > 0 && offRing < RIPPLE_BAND) {
        const push = (1 - offRing / RIPPLE_BAND) * fade * 0.9 * dt;
        p.vx += (dx / distance) * push;
        p.vy += (dy / distance) * push;
      }
    }
  }
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}
export const SPARK_LIFE = 38;
export const MAX_SPARKS = 28;

export function createSparks(
  x: number,
  y: number,
  count = 7,
  rand: () => number = Math.random,
): Spark[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + rand() * 0.6;
    const speed = 1.4 + rand() * 2.2;
    return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0 };
  });
}

export function stepSparks(sparks: Spark[], dt: number): Spark[] {
  return sparks
    .map((s) => ({
      ...s,
      x: s.x + s.vx * dt,
      y: s.y + s.vy * dt,
      vx: s.vx * 0.94,
      vy: s.vy * 0.94,
      age: s.age + dt,
    }))
    .filter((s) => s.age < SPARK_LIFE);
}

export interface Packet {
  a: number;
  b: number;
  /** Progress along the link: 0 at particle `a`, 1 at particle `b`. */
  t: number;
  speed: number;
}
export const MAX_PACKETS = 5;

/** Now and then, sends a small "data packet" along one of the visible links. */
export function maybeSpawnPacket(
  packets: Packet[],
  pairs: [number, number][],
  dt: number,
  rand: () => number = Math.random,
): Packet[] {
  if (packets.length >= MAX_PACKETS || pairs.length === 0 || rand() > 0.025 * dt) return packets;
  const pair = pairs[Math.floor(rand() * pairs.length)];
  if (!pair) return packets;
  return [...packets, { a: pair[0], b: pair[1], t: 0, speed: 0.012 + rand() * 0.012 }];
}

/** Moves packets along their links and drops those that arrived or whose link has stretched too long. */
export function stepPackets(
  packets: Packet[],
  particles: Particle[],
  dt: number,
  maxDistance: number,
): Packet[] {
  return packets
    .map((p) => ({ ...p, t: p.t + p.speed * dt }))
    .filter((p) => {
      const a = particles[p.a];
      const b = particles[p.b];
      return (
        p.t < 1 &&
        a !== undefined &&
        b !== undefined &&
        Math.hypot(a.x - b.x, a.y - b.y) < maxDistance * 1.25
      );
    });
}

export function packetPoint(packet: Packet, particles: Particle[]): Pointer | null {
  const a = particles[packet.a];
  const b = particles[packet.b];
  if (!a || !b) return null;
  return { x: a.x + (b.x - a.x) * packet.t, y: a.y + (b.y - a.y) * packet.t };
}

/** Particles close to the mouse, each with a 0..1 strength (1 = right under the mouse) for drawing a link to it. */
export function pointerLinks(
  particles: Particle[],
  pointer: Pointer,
  radius: number,
): { index: number; strength: number }[] {
  const links: { index: number; strength: number }[] = [];
  particles.forEach((p, index) => {
    const distance = Math.hypot(p.x - pointer.x, p.y - pointer.y);
    if (distance < radius) links.push({ index, strength: 1 - distance / radius });
  });
  return links;
}
