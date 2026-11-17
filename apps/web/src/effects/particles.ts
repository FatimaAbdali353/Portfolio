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
