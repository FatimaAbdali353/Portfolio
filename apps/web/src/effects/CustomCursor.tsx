import { cn, usePrefersReducedMotion } from '@portfolio/ui';
import { useEffect, useRef, useState } from 'react';

const INTERACTIVE =
  'a, button, [role="button"], summary, label, select, input, textarea, [tabindex]:not([tabindex="-1"])';
const TEXT_FIELD =
  'input:not([type="button"], [type="submit"], [type="checkbox"], [type="radio"]), textarea, [contenteditable="true"]';

/** True on a desktop-style device: a precise pointer that can hover. Never on touch screens or phones. */
export function supportsCustomCursor(): boolean {
  return (
    typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

/** Where the trailing ring goes next: it eases toward the mouse, or sticks to it exactly when motion should be reduced. */
export function followStep(current: number, target: number, reduced: boolean): number {
  return reduced ? target : current + (target - current) * 0.18;
}

/**
 * A small dot with a trailing ring that changes over clickable things. It never receives pointer events, so it cannot
 * block clicks, text selection or keyboard use. Off for touch screens. With reduced motion it stays visible but
 * stops trailing and animating: the ring sticks to the mouse and changes instantly.
 */
export function CustomCursor() {
  const reduced = usePrefersReducedMotion();
  const [enabled, setEnabled] = useState(supportsCustomCursor);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(hover: hover) and (pointer: fine)');
    const onChange = () => {
      setEnabled(query.matches);
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);

  const active = enabled;

  useEffect(() => {
    const dotEl = dot.current;
    const ringEl = ring.current;
    if (!active || !dotEl || !ringEl) return;

    document.documentElement.classList.add('custom-cursor');
    let x = -100;
    let y = -100;
    let rx = x;
    let ry = y;
    let scale = 1;
    let frame = 0;

    const show = (value: boolean) => {
      dotEl.style.opacity = value ? '1' : '0';
      ringEl.style.opacity = value ? '1' : '0';
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      x = event.clientX;
      y = event.clientY;
      const target = event.target instanceof Element ? event.target : null;
      show(!target?.closest(TEXT_FIELD)); // over a text field the normal text cursor is used instead
      scale = target?.closest(INTERACTIVE) ? 1.9 : 1;
      if (reduced) paint(); // no animation loop with reduced motion: just follow the mouse
    };
    const onDown = () => {
      scale = 0.8;
      if (reduced) paint();
    };
    const onLeave = () => {
      show(false);
    };
    const paint = () => {
      rx = followStep(rx, x, reduced);
      ry = followStep(ry, y, reduced);
      dotEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      ringEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`;
    };
    const tick = () => {
      paint();
      frame = requestAnimationFrame(tick);
    };

    show(false);
    if (!reduced) frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove('custom-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [active, reduced]);

  if (!active) return null;
  return (
    <>
      <div
        ref={ring}
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed start-0 top-0 z-[1000] size-9 rounded-full border-2 border-primary opacity-0',
          reduced ? 'transition-none' : 'transition-[opacity,scale] duration-200',
        )}
        style={{ boxShadow: '0 0 12px rgb(var(--glow) / var(--glow-a))' }}
      />
      <div
        ref={dot}
        aria-hidden="true"
        className={cn(
          'pointer-events-none fixed start-0 top-0 z-[1000] size-2 rounded-full bg-primary opacity-0',
          reduced ? 'transition-none' : 'transition-opacity duration-200',
        )}
        style={{ boxShadow: '0 0 8px rgb(var(--glow) / var(--glow-a-hover))' }}
      />
    </>
  );
}
