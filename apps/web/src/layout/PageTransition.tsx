import { usePrefersReducedMotion } from '@portfolio/ui';
import { AnimatePresence, motion } from 'motion/react';
import type { ReactNode } from 'react';
import type { Location } from 'react-router';
import { useLocation } from 'react-router';

/** Fade and slide between pages. With reduced motion the pages simply swap. */
/**
 * `render` receives the location captured for this page, so the page that is fading out keeps showing
 * ITS content instead of switching to the new route early.
 */
export function PageTransition({ render }: { render: (location: Location) => ReactNode }) {
  const location = useLocation();
  const { pathname } = location;
  const reduced = usePrefersReducedMotion();
  const move = reduced ? 0 : 16;
  const duration = reduced ? 0 : 0.28;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: move }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -move / 2 }}
        transition={{ duration, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {render(location)}
      </motion.div>
    </AnimatePresence>
  );
}
