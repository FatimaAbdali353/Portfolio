import { usePrefersReducedMotion } from '@portfolio/ui';
import { useEffect, useRef } from 'react';
import type { Glyph, Packet, Particle, Pointer, Ripple, Spark } from './particles';
import {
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
  rippleRadius,
  stepGlyphs,
  stepPackets,
  stepParticles,
  stepRipples,
  stepSparks,
} from './particles';

const LINK_DISTANCE = 120;
const CURSOR_LINK_DISTANCE = 150;
const SPOTLIGHT_RADIUS = 230;

/** `#rrggbb` to `rgba(...)`: canvas gradients need a real transparent color to fade smoothly. */
function withAlpha(hex: string, alpha: number): string {
  const value = /^#([0-9a-f]{6})$/i.exec(hex)?.[1];
  if (!value) return hex;
  const n = parseInt(value, 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/**
 * The living background, in the current palette:
 * - floating particles joined by faint lines, and small "data packets" travelling along those lines;
 * - faint code symbols ({ } </> 01 #) drifting at different depths;
 * - the mouse joins the network (lines to nearby particles), carries a soft spotlight and nudges everything a little;
 * - a click or tap sends out a shockwave ring that pushes particles away, with a few sparks.
 * Pauses when the tab is hidden. With reduced motion it draws one still picture and ignores the mouse.
 */
export function ParticleBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let glyphs: Glyph[] = [];
    let ripples: Ripple[] = [];
    let sparks: Spark[] = [];
    let packets: Packet[] = [];
    let pointer: Pointer | null = null;
    let frame = 0;
    let last = 0;

    /**
     * Read straight from the page, never from React state: React runs this component's code BEFORE the provider has
     * written the new palette onto <html>, so state-based reading always saw the previous palette.
     */
    const colors = () => {
      const root = document.documentElement;
      const css = getComputedStyle(root);
      return {
        dot: css.getPropertyValue('--primary').trim(),
        line: css.getPropertyValue('--secondary').trim(),
        font: css.getPropertyValue('--font-code').trim() || 'monospace',
        strong: root.dataset['theme'] === 'dark',
      };
    };
    let palette_ = colors();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = createParticles(particleCount(width, height, coarse), width, height);
      glyphs = createGlyphs(glyphCount(width, height, coarse), width, height);
      packets = [];
    };

    const draw = (pairs: [number, number][] = nearbyPairs(particles, LINK_DISTANCE)) => {
      const { dot, line, font, strong } = palette_;
      ctx.clearRect(0, 0, width, height);

      // Soft spotlight under the mouse.
      if (pointer) {
        const glow = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          SPOTLIGHT_RADIUS,
        );
        glow.addColorStop(0, withAlpha(dot, strong ? 0.16 : 0.1));
        glow.addColorStop(1, withAlpha(dot, 0));
        ctx.fillStyle = glow;
        ctx.fillRect(
          pointer.x - SPOTLIGHT_RADIUS,
          pointer.y - SPOTLIGHT_RADIUS,
          SPOTLIGHT_RADIUS * 2,
          SPOTLIGHT_RADIUS * 2,
        );
      }

      // Network lines between close particles.
      ctx.lineWidth = 1;
      ctx.strokeStyle = line;
      for (const [i, j] of pairs) {
        const a = particles[i];
        const b = particles[j];
        if (!a || !b) continue;
        ctx.globalAlpha =
          (1 - Math.hypot(a.x - b.x, a.y - b.y) / LINK_DISTANCE) * (strong ? 0.28 : 0.2);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // The mouse joins the network.
      if (pointer) {
        ctx.strokeStyle = dot;
        for (const { index, strength } of pointerLinks(particles, pointer, CURSOR_LINK_DISTANCE)) {
          const p = particles[index];
          if (!p) continue;
          ctx.globalAlpha = strength * (strong ? 0.55 : 0.4);
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }

      // Particles.
      ctx.globalAlpha = strong ? 0.8 : 0.55;
      ctx.fillStyle = dot;
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Data packets travelling along the lines (a bright dot with a soft halo).
      for (const packet of packets) {
        const at = packetPoint(packet, particles);
        if (!at) continue;
        ctx.fillStyle = line;
        ctx.globalAlpha = strong ? 0.3 : 0.22;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = strong ? 1 : 0.85;
        ctx.beginPath();
        ctx.arc(at.x, at.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Faint code symbols, shifting slightly with the mouse for a feeling of depth.
      const shiftX = pointer ? ((pointer.x - width / 2) / width) * -22 : 0;
      const shiftY = pointer ? ((pointer.y - height / 2) / height) * -22 : 0;
      ctx.fillStyle = dot;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = strong ? 0.17 : 0.14;
      glyphs.forEach((g, i) => {
        ctx.fillStyle = i % 2 === 0 ? dot : line; // alternate the two palette colors
        ctx.save();
        ctx.translate(g.x + shiftX * g.depth, g.y + shiftY * g.depth);
        ctx.rotate(g.rotation);
        ctx.font = `${g.size}px ${font}`;
        ctx.fillText(g.text, 0, 0);
        ctx.restore();
      });

      // Click shockwaves and sparks.
      ctx.strokeStyle = dot;
      for (const ripple of ripples) {
        ctx.globalAlpha = (1 - ripple.age / RIPPLE_LIFE) * (strong ? 0.6 : 0.45);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, rippleRadius(ripple), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = line;
      for (const spark of sparks) {
        ctx.globalAlpha = 1 - spark.age / 38;
        ctx.beginPath();
        ctx.arc(spark.x, spark.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      stepParticles(particles, width, height, dt, pointer);
      applyRipples(particles, ripples, dt);
      ripples = stepRipples(ripples, dt);
      stepGlyphs(glyphs, width, height, dt, pointer);
      sparks = stepSparks(sparks, dt);
      const pairs = nearbyPairs(particles, LINK_DISTANCE);
      packets = stepPackets(maybeSpawnPacket(packets, pairs, dt), particles, dt, LINK_DISTANCE);
      draw(pairs);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame === 0 && !reduced) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      pointer = event.pointerType === 'mouse' ? { x: event.clientX, y: event.clientY } : null;
    };
    const onPointerLeave = () => {
      pointer = null;
    };
    // A click or tap anywhere sends out a shockwave; touch screens get it too.
    const onPointerDown = (event: PointerEvent) => {
      ripples = addRipple(ripples, event.clientX, event.clientY);
      sparks = [...sparks, ...createSparks(event.clientX, event.clientY)].slice(-MAX_SPARKS);
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };
    const onResize = () => {
      resize();
      draw();
    };
    // Recolor the moment the palette or theme attribute changes on <html>.
    const observer = new MutationObserver(() => {
      palette_ = colors();
      if (reduced) draw(); // the animated version repaints every frame anyway
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-palette'],
    });

    resize();
    palette_ = colors();
    draw();
    start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if (!reduced) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.documentElement.addEventListener('pointerleave', onPointerLeave);
    }
    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 size-full"
    />
  );
}
