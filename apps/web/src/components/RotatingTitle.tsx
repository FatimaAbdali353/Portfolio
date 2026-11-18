import { usePrefersReducedMotion } from '@portfolio/ui';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

const INTERVAL_MS = 2800;

/**
 * The job titles, one at a time, changing every few seconds. Screen readers get the full list once (not a
 * constantly changing line). With reduced motion nothing rotates: the first title stays.
 */
export function RotatingTitle({ titles }: { titles: readonly string[] }) {
  const reduced = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced || titles.length < 2) return;
    const timer = setInterval(() => {
      setIndex((current) => current + 1);
    }, INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reduced, titles.length]);

  if (titles.length === 0) return null;
  const current = titles[index % titles.length] ?? '';
  return (
    <p className="flex min-h-9 items-center gap-2 font-mono text-lg text-secondary sm:text-xl">
      <span className="sr-only">{titles.join(', ')}</span>
      <span aria-hidden="true" className="text-primary">
        &gt;_
      </span>
      <span aria-hidden="true" className="relative">
        <motion.span
          key={current}
          className="block"
          initial={reduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          {current}
        </motion.span>
      </span>
    </p>
  );
}
