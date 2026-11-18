import type { ContentVersion } from '@portfolio/types';
import { useState } from 'react';
import { Link } from 'react-router';
import { ACTION_LOOK, SOURCE_LABEL, groupChanges, limitRows } from '../content/activity';

/** What the list needs to know about the item a change belongs to. */
export interface ChangedItem {
  title: string;
  /** "Project", "Certificate", ... */
  kind: string;
  /** Where the item is opened in the dashboard. */
  to: string;
}

const PAGE = 10;

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });

/**
 * The change log, organized: a heading per day, one row per item (title, kind, who changed it) and the steps that
 * happened to it as colored pills in order, such as Created, Updated, Published. Ten rows at first, then "Show more".
 */
export function RecentChanges({
  changes,
  find,
  now = new Date(),
}: {
  changes: readonly ContentVersion[];
  find: (entryId: string) => ChangedItem | undefined;
  now?: Date;
}) {
  const [shown, setShown] = useState(PAGE);
  if (changes.length === 0) return <p className="text-muted">No changes yet.</p>;
  const { days, hidden } = limitRows(groupChanges(changes, now), shown);

  return (
    <div className="space-y-6">
      {days.map((day) => (
        <div key={day.key} className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{day.label}</h3>
          <ul className="space-y-2">
            {day.rows.map((row) => {
              const item = find(row.entryId);
              return (
                <li
                  key={row.key}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-border px-4 py-3"
                >
                  <div className="min-w-0">
                    {item ? (
                      <Link to={item.to} className="font-medium hover:underline">
                        {item.title}
                      </Link>
                    ) : (
                      <span className="font-medium text-muted">Removed item</span>
                    )}
                    <p className="text-sm text-muted">
                      {item?.kind ?? 'Item'} · {SOURCE_LABEL[row.source]}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {row.steps.map((step, index) => (
                      <span
                        key={`${step.action}-${String(index)}`}
                        className="status-pill"
                        data-status={ACTION_LOOK[step.action].status}
                      >
                        {ACTION_LOOK[step.action].label}
                        {step.times > 1 ? ` ×${String(step.times)}` : ''}
                      </span>
                    ))}
                    <time dateTime={row.at} className="min-w-[4.5rem] text-end text-sm text-muted">
                      {time(row.at)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => {
            setShown((n) => n + PAGE);
          }}
          className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:underline"
        >
          Show {Math.min(hidden, PAGE)} more
        </button>
      ) : null}
    </div>
  );
}
