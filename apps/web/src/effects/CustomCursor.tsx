import { usePrefersReducedMotion } from '@portfolio/ui';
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

/**
 * A small dot with a trailing ring that changes over clickable things. It never receives pointer events, so it cannot
 * block clicks, text selection or keyboard use. Off for touch screens and for visitors who asked for reduced motion.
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

  const active = enabled && !reduced;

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
    };
    const onDown = () => {
      scale = 0.8;
    };
    const onLeave = () => {
      show(false);
    };
    const tick = () => {
      rx += (x - rx) * 0.18;
      ry += (y - ry) * 0.18;
      dotEl.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
      ringEl.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`;
      frame = requestAnimationFrame(tick);
    };

    show(false);
    frame = requestAnimationFrame(tick);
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
  }, [active]);

  if (!active) return null;
  return (
    <>
      <div
        ref={ring}
        aria-hidden="true"
        className="pointer-events-none fixed start-0 top-0 z-[1000] size-9 rounded-full border-2 border-primary opacity-0 transition-[opacity,scale] duration-200"
        style={{ boxShadow: '0 0 12px rgb(var(--glow) / var(--glow-a))' }}
      />
      <div
        ref={dot}
        aria-hidden="true"
        className="pointer-events-none fixed start-0 top-0 z-[1000] size-2 rounded-full bg-primary opacity-0 transition-opacity duration-200"
        style={{ boxShadow: '0 0 8px rgb(var(--glow) / var(--glow-a-hover))' }}
      />
    </>
  );
}
