import {
  LanguageSwitcher,
  PaletteSwitcher,
  ThemeToggle,
  usePrefersReducedMotion,
} from '@portfolio/ui';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { useDictionary } from '../i18n';
import { APP_ROUTES } from '../routes';
import { NavItem } from './NavItem';

/**
 * Phone and tablet navigation: a floating rounded bar at the bottom, plus the display settings in a small pill at the
 * top corner so they stay reachable without crowding the bar.
 */
export function BottomNav() {
  const t = useDictionary();
  const reduced = usePrefersReducedMotion();
  const { pathname } = useLocation();
  const list = useRef<HTMLUListElement>(null);

  // On narrow phones the icons scroll sideways; keep the current page in view.
  useEffect(() => {
    const active = list.current?.querySelector('[aria-current="page"]');
    active?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: reduced ? 'auto' : 'smooth',
    });
  }, [pathname, reduced]);

  return (
    <>
      <div
        role="group"
        aria-label={t.settings}
        className="fixed end-3 top-3 z-40 flex items-center gap-2 rounded-full border border-border bg-surface/80 px-2 py-1 backdrop-blur-md lg:hidden"
      >
        <ThemeToggle labels={t.theme} className="size-9" />
        <PaletteSwitcher labels={t.palette} />
        <LanguageSwitcher labels={t.language} />
      </div>
      <nav
        aria-label={t.nav.label}
        className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-full border border-border bg-surface/85 px-2 py-1.5 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        <ul
          ref={list}
          className="no-scrollbar flex snap-x items-center justify-between gap-0.5 overflow-x-auto"
        >
          {APP_ROUTES.map(({ key, path, icon }) => (
            <li key={key} className="snap-center">
              <NavItem
                to={path}
                label={t.nav[key]}
                icon={icon}
                indicatorId="bottom-active"
                className="size-10 sm:size-11"
                instant={reduced}
              />
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
