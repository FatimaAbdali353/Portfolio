import { usePrefersReducedMotion } from '@portfolio/ui';
import { useEffect, useRef } from 'react';
import type { Particle, Pointer } from './particles';
import { createParticles, nearbyPairs, particleCount, stepParticles } from './particles';

const LINK_DISTANCE = 120;

/**
 * Small floating particles joined by faint lines, in the current palette. They react to the mouse on desktop and
 * just drift on touch screens. Pauses when the tab is hidden; with reduced motion it draws one still frame.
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
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const strong = palette_.strong;
      ctx.lineWidth = 1;
      for (const [i, j] of nearbyPairs(particles, LINK_DISTANCE)) {
        const a = particles[i];
        const b = particles[j];
        if (!a || !b) continue;
        const fade = 1 - Math.hypot(a.x - b.x, a.y - b.y) / LINK_DISTANCE;
        ctx.globalAlpha = fade * (strong ? 0.28 : 0.2);
        ctx.strokeStyle = palette_.line;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.globalAlpha = strong ? 0.8 : 0.55;
      ctx.fillStyle = palette_.dot;
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 16.67, 3);
      last = now;
      stepParticles(particles, width, height, dt, pointer);
      draw();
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
    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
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
    const onResize = () => {
      resize();
      draw();
    };

    resize();
    palette_ = colors();
    draw();
    start();
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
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
