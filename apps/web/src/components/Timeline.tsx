import type { ReactNode } from 'react';
import { Reveal } from './Reveal';

/** A vertical timeline: a line at the start edge (left in English, right in Arabic) and a glowing node per milestone. */
export function Timeline<T extends { id: string }>({
  items,
  children,
}: {
  items: readonly T[];
  children: (item: T) => ReactNode;
}) {
  return (
    <ol className="relative space-y-8">
      <span
        aria-hidden="true"
        className="absolute inset-y-2 start-[0.6rem] w-px bg-gradient-to-b from-primary/70 via-secondary/50 to-transparent"
      />
      {items.map((item, index) => (
        <li key={item.id} className="relative ps-10 sm:ps-12">
          <span
            aria-hidden="true"
            className="fx-ring absolute start-0 top-9 size-[1.35rem]"
            style={{ boxShadow: '0 0 12px rgb(var(--glow) / var(--glow-a))' }}
          >
            <span className="block size-full rounded-full bg-background" />
          </span>
          <Reveal delay={Math.min(index, 3) * 0.06}>{children(item)}</Reveal>
        </li>
      ))}
    </ol>
  );
}
