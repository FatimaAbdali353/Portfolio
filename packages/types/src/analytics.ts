import { z } from 'zod';

/** The pages that are counted. Anything else is counted as "/other", so no stray text is ever stored. */
export const ANALYTICS_PATHS = [
  '/',
  '/about',
  '/education',
  '/experience',
  '/certificates',
  '/skills',
  '/projects',
  '/contact',
  '/other',
] as const;
export const DEVICE_CLASSES = ['mobile', 'tablet', 'desktop'] as const;
export type DeviceClass = (typeof DEVICE_CLASSES)[number];

/** What the website tells the API when a page is shown. Deliberately tiny and anonymous. */
export const pageViewSchema = z
  .object({
    path: z.string().min(1).max(200),
    locale: z.enum(['en', 'ar']),
    device: z.enum(DEVICE_CLASSES),
    /** The address of the page the visitor came from, if any. Only its host name is kept. */
    referrer: z.string().max(500).optional(),
  })
  .strict();
export type PageViewInput = z.infer<typeof pageViewSchema>;

/** A page view as stored: no address, no identifier. */
export interface PageView {
  path: string;
  locale: 'en' | 'ar';
  device: DeviceClass;
  referrerHost: string | null;
}

export interface AnalyticsSummary {
  days: number;
  total: number;
  /** One entry for every day in the range, including days with no views. */
  perDay: { date: string; count: number }[];
  topPages: { path: string; count: number }[];
  referrers: { host: string; count: number }[];
  locales: { locale: string; count: number }[];
  devices: { device: string; count: number }[];
}
