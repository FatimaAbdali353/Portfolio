import type { LucideIcon } from 'lucide-react';
import { Award, Briefcase, Code, GraduationCap, House, Layers, Mail, User } from 'lucide-react';

export type RouteKey =
  | 'home'
  | 'about'
  | 'education'
  | 'experience'
  | 'certificates'
  | 'skills'
  | 'projects'
  | 'contact';

export interface AppRoute {
  key: RouteKey;
  path: string;
  icon: LucideIcon;
}

/** The eight public pages, in navigation order. Separate routes, not one long page. */
export const APP_ROUTES: readonly AppRoute[] = [
  { key: 'home', path: '/', icon: House },
  { key: 'about', path: '/about', icon: User },
  { key: 'education', path: '/education', icon: GraduationCap },
  { key: 'experience', path: '/experience', icon: Briefcase },
  { key: 'certificates', path: '/certificates', icon: Award },
  { key: 'skills', path: '/skills', icon: Code },
  { key: 'projects', path: '/projects', icon: Layers },
  { key: 'contact', path: '/contact', icon: Mail },
];
