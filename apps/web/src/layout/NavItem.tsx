import { cn } from '@portfolio/ui';
import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';
import { NavLink } from 'react-router';

interface Props {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Unique per navigation bar, so the active circle can glide between items inside it. */
  indicatorId: string;
  instant: boolean;
  tooltip?: 'side' | 'none';
  className?: string;
}

/** One navigation icon: named for screen readers, with a tooltip, and a circle that glides to the active page. */
export function NavItem({
  to,
  label,
  icon: Icon,
  indicatorId,
  instant,
  tooltip = 'none',
  className,
}: Props) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      aria-label={label}
      className={({ isActive }) =>
        cn(
          'group relative flex size-11 shrink-0 items-center justify-center rounded-full transition-colors',
          isActive ? 'text-primary' : 'text-muted hover:text-foreground',
          className,
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <motion.span
              layoutId={indicatorId}
              aria-hidden="true"
              className="fx-neon absolute inset-0 rounded-full"
              transition={
                instant ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }
              }
            />
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full bg-primary/0 transition-colors group-hover:bg-primary/10"
            />
          )}
          <Icon aria-hidden="true" className="relative size-5" />
          {tooltip === 'side' ? (
            <span
              role="presentation"
              className="pointer-events-none absolute start-full ms-3 whitespace-nowrap rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-sm text-foreground opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {label}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}
