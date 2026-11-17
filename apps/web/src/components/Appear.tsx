import { usePrefersReducedMotion } from '@portfolio/ui';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';

/** Fades and slides in as soon as the page shows, one after another when given growing delays. Plain with reduced motion. */
export function Appear({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
