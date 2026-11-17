import { cn } from '@portfolio/ui';
import { useState } from 'react';
import { useAnalytics } from '../api/hooks';

const RANGES = [7, 30, 90, 365] as const;
const PAGE_NAMES: Record<string, string> = {
  '/': 'Home',
  '/about': 'About',
  '/education': 'Education',
  '/experience': 'Experience',
  '/certificates': 'Certificates',
  '/skills': 'Skills',
  '/projects': 'Projects',
  '/contact': 'Contact',
  '/other': 'Other pages',
};
const LANGUAGE: Record<string, string> = { en: 'English', ar: 'Arabic' };
const DEVICE: Record<string, string> = { mobile: 'Phone', tablet: 'Tablet', desktop: 'Computer' };
const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** A list of "name, how many, a bar" that also reads well as plain text. */
function BreakdownList({
  title,
  rows,
  total,
  empty,
}: {
  title: string;
  rows: { name: string; count: number }[];
  total: number;
  empty: string;
}) {
  return (
    <section aria-label={title} className="space-y-3 rounded-2xl border border-border p-5">
      <h2 className="font-display text-lg font-semibold">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-muted">{empty}</p> : null}
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.name} className="space-y-1 text-sm">
            <span className="flex justify-between gap-3">
              <span className="min-w-0 truncate">{row.name}</span>
              <span className="text-muted">
                {row.count}
                {total > 0 ? ` · ${String(Math.round((row.count / total) * 100))}%` : ''}
              </span>
            </span>
            <span aria-hidden="true" className="block h-1.5 rounded-full bg-surface">
              <span
                className="fx-ring-fill block h-full rounded-full bg-primary"
                style={{
                  width: `${String(total > 0 ? Math.max(2, (row.count / total) * 100) : 0)}%`,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * How many people visit, which pages they open, where they come from, which language and device they use.
 * Counting is anonymous (no cookies, no IP addresses, no visitor ids), and visitors who send "Do Not Track" are not counted.
 */
export function AnalyticsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const analytics = useAnalytics(days);
  const data = analytics.data;
  const peak = Math.max(1, ...(data?.perDay.map((d) => d.count) ?? [0]));
  const average = data ? Math.round((data.total / data.days) * 10) / 10 : 0;

  return (
    <section className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Analytics</h1>
        <ul aria-label="Time range" className="flex flex-wrap gap-2">
          {RANGES.map((range) => (
            <li key={range}>
              <button
                type="button"
                aria-pressed={days === range}
                onClick={() => {
                  setDays(range);
                }}
                className={cn(
                  'rounded-full border-2 px-4 py-1.5 text-sm font-medium',
                  days === range ? 'fx-neon' : 'fx-lit fx-lit-border text-foreground',
                )}
              >
                {range === 365 ? '1 year' : `${String(range)} days`}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-muted">
        Anonymous counts only: no cookies, no IP addresses and no way to recognise a visitor.
        Visitors who send “Do Not Track” are not counted.
      </p>

      {analytics.isPending ? <p role="status">Loading…</p> : null}
      {analytics.isError ? <p role="alert">Could not load the numbers. Please try again.</p> : null}

      {data ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-3">
            <li className="fx-card space-y-1 rounded-2xl p-5">
              <span className="block text-sm text-muted">Page views</span>
              <span className="block font-display text-3xl font-bold">{data.total}</span>
            </li>
            <li className="fx-card space-y-1 rounded-2xl p-5">
              <span className="block text-sm text-muted">Average per day</span>
              <span className="block font-display text-3xl font-bold">{average}</span>
            </li>
            <li className="fx-card space-y-1 rounded-2xl p-5">
              <span className="block text-sm text-muted">Most viewed page</span>
              <span className="block font-display text-3xl font-bold">
                {data.topPages[0]
                  ? (PAGE_NAMES[data.topPages[0].path] ?? data.topPages[0].path)
                  : '—'}
              </span>
            </li>
          </ul>

          {data.total === 0 ? (
            <p className="rounded-2xl border border-border p-6 text-muted">
              No visits in this time range yet. Visits from the published website appear here.
            </p>
          ) : null}

          <section
            aria-labelledby="per-day"
            className="space-y-3 rounded-2xl border border-border p-5"
          >
            <h2 id="per-day" className="font-display text-lg font-semibold">
              Views per day
            </h2>
            <div
              role="img"
              aria-label={`Views per day over ${String(data.days)} days: ${String(data.total)} in total, up to ${String(peak === 1 && data.total === 0 ? 0 : peak)} on the busiest day.`}
              className="flex h-40 items-end gap-px"
            >
              {data.perDay.map((day) => (
                <span
                  key={day.date}
                  title={`${shortDate(day.date)}: ${String(day.count)}`}
                  className="flex-1 rounded-t bg-primary/80"
                  style={{
                    height: `${String(day.count === 0 ? 1 : Math.max(4, (day.count / peak) * 100))}%`,
                  }}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted" aria-hidden="true">
              <span>{data.perDay[0] ? shortDate(data.perDay[0].date) : ''}</span>
              <span>{data.perDay.at(-1) ? shortDate(data.perDay.at(-1)?.date ?? '') : ''}</span>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Show the numbers as a table</summary>
              <table className="mt-3 w-full text-start">
                <caption className="sr-only">Views per day</caption>
                <thead>
                  <tr>
                    <th scope="col" className="py-1 text-start font-medium">
                      Day
                    </th>
                    <th scope="col" className="py-1 text-start font-medium">
                      Views
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.perDay].reverse().map((day) => (
                    <tr key={day.date} className="border-t border-border">
                      <th scope="row" className="py-1 text-start font-normal">
                        {shortDate(day.date)}
                      </th>
                      <td className="py-1">{day.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <BreakdownList
              title="Top pages"
              total={data.total}
              empty="No page views yet."
              rows={data.topPages.map((p) => ({
                name: PAGE_NAMES[p.path] ?? p.path,
                count: p.count,
              }))}
            />
            <BreakdownList
              title="Where visitors come from"
              total={data.total}
              empty="No other websites have sent visitors yet."
              rows={data.referrers.map((r) => ({ name: r.host, count: r.count }))}
            />
            <BreakdownList
              title="Language"
              total={data.total}
              empty="No data yet."
              rows={data.locales.map((l) => ({
                name: LANGUAGE[l.locale] ?? l.locale,
                count: l.count,
              }))}
            />
            <BreakdownList
              title="Device"
              total={data.total}
              empty="No data yet."
              rows={data.devices.map((d) => ({
                name: DEVICE[d.device] ?? d.device,
                count: d.count,
              }))}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
