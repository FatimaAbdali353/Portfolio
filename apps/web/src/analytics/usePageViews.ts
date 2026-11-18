import { usePreferences } from '@portfolio/ui';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { currentTrackingEnvironment, sendPageView, shouldTrack } from './track';

/** Counts each page the visitor opens (once per page change). The page that linked here is sent only with the first one. */
export function usePageViews(enabled: boolean): void {
  const { pathname } = useLocation();
  const { locale } = usePreferences();
  const last = useRef<string | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (!enabled || last.current === pathname || !shouldTrack(currentTrackingEnvironment())) return;
    last.current = pathname;
    sendPageView({
      path: pathname,
      locale,
      width: window.innerWidth,
      referrer: first.current ? document.referrer : undefined,
    });
    first.current = false;
  }, [enabled, pathname, locale]);
}
