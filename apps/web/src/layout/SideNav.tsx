import {
  LanguageSwitcher,
  PaletteSwitcher,
  ThemeToggle,
  usePrefersReducedMotion,
} from '@portfolio/ui';
import { useDictionary } from '../i18n';
import { APP_ROUTES } from '../routes';
import { NavItem } from './NavItem';

/** Desktop navigation: a floating vertical pill at the start edge (left in English, right in Arabic). */
export function SideNav() {
  const t = useDictionary();
  const reduced = usePrefersReducedMotion();
  return (
    <nav
      aria-label={t.nav.label}
      className="fixed start-4 top-1/2 z-40 hidden w-[4.25rem] -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-border bg-surface/80 px-1.5 py-3 backdrop-blur-md lg:flex"
    >
      <ul className="flex flex-col items-center gap-1">
        {APP_ROUTES.map(({ key, path, icon }) => (
          <li key={key}>
            <NavItem
              to={path}
              label={t.nav[key]}
              icon={icon}
              indicatorId="side-active"
              instant={reduced}
              tooltip="side"
            />
          </li>
        ))}
      </ul>
      <hr className="my-2 w-8 border-border" />
      <div role="group" aria-label={t.settings} className="flex w-full flex-col items-center gap-3">
        <ThemeToggle labels={t.theme} />
        <PaletteSwitcher labels={t.palette} orientation="vertical" />
        <LanguageSwitcher labels={t.language} orientation="vertical" />
      </div>
    </nav>
  );
}
