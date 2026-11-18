import { usePrefersReducedMotion } from '@portfolio/ui';
import { useEffect, useState } from 'react';
import { supportsCustomCursor } from './CustomCursor';

interface Pointer {
  type: string;
  x: number;
  y: number;
}

/** Review aid on the style guide page: shows what this browser reports, to find out why the custom cursor is or is not showing. */
export function CursorDiagnostics() {
  const reduced = usePrefersReducedMotion();
  const [pointer, setPointer] = useState<Pointer | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      setPointer({
        type: event.pointerType,
        x: Math.round(event.clientX),
        y: Math.round(event.clientY),
      });
      setTick((n) => n + 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  const yesNo = (value: boolean) => (value ? 'yes' : 'no');
  const rows: [string, string][] = [
    ['Mouse-like device (can hover, precise pointer)', yesNo(supportsCustomCursor())],
    ['"Reduce motion" is on', yesNo(reduced)],
    [
      'Custom cursor on the page',
      yesNo(document.querySelectorAll('[data-custom-cursor]').length === 2),
    ],
    ['Normal arrow hidden', yesNo(document.documentElement.classList.contains('custom-cursor'))],
    [
      'Last pointer seen',
      pointer ? `${pointer.type} at ${pointer.x}, ${pointer.y}` : 'none yet: move the mouse',
    ],
  ];
  return (
    <dl
      data-updates={tick}
      className="grid max-w-xl grid-cols-[1fr_auto] gap-x-6 gap-y-1 rounded-2xl border border-border bg-surface p-4 font-mono text-sm"
    >
      {rows.map(([label, value]) => (
        <div key={label} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-muted">{label}</dt>
          <dd className="text-end">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
