import type { AnalyticsSummary, PageView } from '@portfolio/types';
import { ANALYTICS_PATHS } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

/** Anonymous page-view counting. Nothing here can identify a visitor. */
export interface AnalyticsStore {
  record(view: PageView, today: Date): Promise<void>;
  summary(days: number, today: Date): Promise<AnalyticsSummary>;
}

const day = (date: Date): string => date.toISOString().slice(0, 10);

/** The path as counted: only the eight pages (without a trailing slash), everything else is "/other". */
export function normalizePath(path: string): string {
  const clean = (path.split(/[?#]/)[0] ?? '/').replace(/\/+$/, '') || '/';
  return (ANALYTICS_PATHS as readonly string[]).includes(clean) && clean !== '/other'
    ? clean
    : '/other';
}

/** Only the site's name, without "www.", and nothing when it is the website itself or not an address. */
export function referrerHostOf(
  referrer: string | undefined,
  ownHosts: readonly string[],
): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host.length > 100 || host === 'localhost' || ownHosts.includes(host)) return null;
    return host;
  } catch {
    return null;
  }
}

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python-requests/i;
/** Obvious robots are not counted. (The browser's name is only looked at, never stored.) */
export const looksLikeBot = (userAgent: string | undefined): boolean =>
  !userAgent || BOT.test(userAgent);

/** The days of the range as dates (oldest first), with 0 for days without views. */
export function fillDays(
  rows: readonly { date: string; count: number }[],
  days: number,
  today: Date,
): { date: string; count: number }[] {
  const counts = new Map(rows.map((r) => [r.date, r.count]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - (days - 1 - i)),
    );
    return { date: day(d), count: counts.get(day(d)) ?? 0 };
  });
}

const summaryRow = z.object({
  total: z.number(),
  perDay: z.array(z.object({ date: z.string(), count: z.number() })),
  topPages: z.array(z.object({ path: z.string(), count: z.number() })),
  referrers: z.array(z.object({ host: z.string(), count: z.number() })),
  locales: z.array(z.object({ locale: z.string(), count: z.number() })),
  devices: z.array(z.object({ device: z.string(), count: z.number() })),
});

export function createSupabaseAnalyticsStore(url: string, serviceRoleKey: string): AnalyticsStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async record(view, today) {
      const { error } = await db.from('page_views').insert({
        viewed_on: day(today),
        path: view.path,
        locale: view.locale,
        device: view.device,
        referrer_host: view.referrerHost,
      });
      if (error) throw new Error(`Database error: ${error.message}`);
    },
    async summary(days, today) {
      const result: { data: unknown; error: { message: string } | null } = await db.rpc(
        'analytics_summary',
        { p_days: days },
      );
      if (result.error) throw new Error(`Database error: ${result.error.message}`);
      const parsed = summaryRow.parse(result.data);
      return { days, ...parsed, perDay: fillDays(parsed.perDay, days, today) };
    },
  };
}

/** In-memory copy for tests (same results as the SQL function). */
export function createMemoryAnalyticsStore(): AnalyticsStore & {
  rows: (PageView & { day: string })[];
} {
  const rows: (PageView & { day: string })[] = [];
  const top = <K extends string>(items: string[], key: K, limit = 10) => {
    const counts = new Map<string, number>();
    for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([name, count]) => ({ [key]: name, count }) as Record<K, string> & { count: number });
  };
  return {
    rows,
    record(view, today) {
      rows.push({ ...view, day: day(today) });
      return Promise.resolve();
    },
    summary(days, today) {
      const first = fillDays([], days, today)[0]?.date ?? day(today);
      const inRange = rows.filter((r) => r.day >= first);
      const perDay = [...new Set(inRange.map((r) => r.day))].map((d) => ({
        date: d,
        count: inRange.filter((r) => r.day === d).length,
      }));
      return Promise.resolve({
        days,
        total: inRange.length,
        perDay: fillDays(perDay, days, today),
        topPages: top(
          inRange.map((r) => r.path),
          'path',
        ),
        referrers: top(
          inRange.flatMap((r) => (r.referrerHost ? [r.referrerHost] : [])),
          'host',
        ),
        locales: top(
          inRange.map((r) => r.locale),
          'locale',
        ),
        devices: top(
          inRange.map((r) => r.device),
          'device',
        ),
      });
    },
  };
}
