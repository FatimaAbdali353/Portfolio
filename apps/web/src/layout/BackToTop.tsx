import { Button, cn, usePrefersReducedMotion } from '@portfolio/ui';
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDictionary } from '../i18n';

const SHOW_AFTER = 480;

/** Appears after scrolling down. On phones it sits above the bottom navigation so the two never overlap. */
export function BackToTop() {
  const t = useDictionary();
  const reduced = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > SHOW_AFTER);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <Button
      size="icon"
      aria-label={t.backToTop}
      title={t.backToTop}
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() => {
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      }}
      className={cn(
        'fixed end-4 bottom-24 z-40 transition-opacity duration-300 lg:bottom-8 lg:end-8',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      <ArrowUp aria-hidden="true" />
    </Button>
  );
}
