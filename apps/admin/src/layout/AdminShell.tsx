import { Button, PaletteSwitcher, SkipLink, ThemeToggle } from '@portfolio/ui';
import { useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Bell,
  Bot,
  Briefcase,
  ChartColumn,
  Code,
  FolderTree,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Rocket,
  Settings,
  Trash2,
  TriangleAlert,
  User,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useUnreadCount } from '../api/hooks';
import { useAuth } from '../auth/AuthProvider';
import type { ContentType } from '@portfolio/types';
import { MENU_TYPES, TYPES } from '../content/config';

const TYPE_ICONS: Record<ContentType, LucideIcon> = {
  project: Layers,
  experience: Briefcase,
  education: GraduationCap,
  certificate: Award,
  skill: Code,
  skill_category: FolderTree,
  about_card: User,
  contact_link: Mail,
  site_setting: Settings,
};

const LABELS = {
  theme: { switchToLight: 'Switch to light mode', switchToDark: 'Switch to dark mode' },
  palette: {
    group: 'Color palette',
    options: { 'purple-pink': 'Purple and pink', 'amber-orange': 'Amber and orange' },
  },
} as const;

interface Item {
  to: string;
  label: string;
  icon?: LucideIcon;
  end?: boolean;
}
const ITEMS: Item[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  ...MENU_TYPES.map((type) => ({
    to: `/content/${TYPES[type].slug}`,
    label: TYPES[type].plural,
    icon: TYPE_ICONS[type],
  })),
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/analytics', label: 'Analytics', icon: ChartColumn },
  { to: '/assistant', label: 'AI assistant', icon: Bot },
  { to: '/deployments', label: 'Deployments', icon: Rocket },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/errors', label: 'Website errors', icon: TriangleAlert },
  { to: '/trash', label: 'Trash', icon: Trash2 },
];

/** Side menu (a drop-down menu on small screens), top bar with theme controls and Sign out, and the page itself. */
export function AdminShell() {
  const { signedIn, logout } = useAuth();
  const location = useLocation();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const unread = useUnreadCount();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);
  // Nothing from one sign-in is kept for the next.
  useEffect(
    () => () => {
      client.clear();
    },
    [client],
  );

  if (!signedIn)
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    );

  const nav = (
    <ul className="space-y-1">
      {ITEMS.map(({ to, label, icon: Icon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            {...(end ? { end } : {})}
            className={({ isActive }) =>
              `flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-medium ${isActive ? 'fx-neon' : 'fx-lit text-foreground'}`
            }
          >
            {Icon ? (
              <Icon aria-hidden="true" className="size-4" />
            ) : (
              <span aria-hidden="true" className="size-4" />
            )}
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <SkipLink label="Skip to main content" />
      <aside className="fixed inset-y-0 start-0 z-20 hidden w-64 flex-col gap-6 overflow-y-auto border-e border-border bg-surface p-4 lg:flex">
        <p className="fx-title px-2 font-display text-xl font-bold">Portfolio Admin</p>
        <nav aria-label="Main">{nav}</nav>
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur lg:ms-64">
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </Button>
        <div className="ms-auto flex items-center gap-3">
          <NavLink
            to="/notifications"
            className="fx-lit relative inline-flex size-11 items-center justify-center rounded-full border-2 border-transparent"
            aria-label={
              unread.data ? `Notifications, ${String(unread.data)} unread` : 'Notifications'
            }
          >
            <Bell aria-hidden="true" className="size-5" />
            {unread.data ? (
              <span
                aria-hidden="true"
                className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-secondary px-1 text-[0.7rem] font-bold leading-5 text-primary-foreground"
              >
                {unread.data > 99 ? '99+' : unread.data}
              </span>
            ) : null}
          </NavLink>
          <PaletteSwitcher labels={LABELS.palette} />
          <ThemeToggle labels={LABELS.theme} />
          <Button
            variant="secondary"
            size="sm"
            className="whitespace-nowrap"
            onClick={() => {
              logout('manual');
            }}
          >
            <LogOut aria-hidden="true" className="size-4" />
            <span className="max-sm:sr-only">Sign out</span>
          </Button>
        </div>
      </header>
      {open ? (
        <nav aria-label="Main" className="border-b border-border bg-surface p-4 lg:hidden">
          {nav}
        </nav>
      ) : null}
      <main id="main" tabIndex={-1} className="px-4 py-8 outline-none sm:px-8 lg:ms-64">
        <Outlet />
      </main>
    </>
  );
}
