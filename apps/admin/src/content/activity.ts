import type { ContentVersion } from '@portfolio/types';

type Action = ContentVersion['action'];
type Source = ContentVersion['source'];

/** The words and the color for each kind of change (the colors are the same status colors used everywhere else). */
export const ACTION_LOOK: Record<
  Action,
  { label: string; status: 'planned' | 'in_progress' | 'completed' | 'failed' }
> = {
  create: { label: 'Created', status: 'planned' },
  update: { label: 'Updated', status: 'in_progress' },
  publish: { label: 'Published', status: 'completed' },
  trash: { label: 'Moved to Trash', status: 'failed' },
  untrash: { label: 'Taken out of Trash', status: 'in_progress' },
  restore: { label: 'Old version restored', status: 'in_progress' },
};

export const SOURCE_LABEL: Record<Source, string> = {
  dashboard: 'Dashboard',
  mcp: 'AI assistant',
  restore: 'Restore',
  system: 'System',
};

/** What happened to one item on one day, from one source: the steps in the order they happened. */
export interface ChangeRow {
  key: string;
  entryId: string;
  source: Source;
  steps: { action: Action; times: number }[];
  /** The time of the newest step. */
  at: string;
}

export interface ChangeDay {
  key: string;
  label: string;
  rows: ChangeRow[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (date: Date) =>
  `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** "Today", "Yesterday", otherwise a short date such as "Mon, Nov 17" (with the year when it is not this year). */
export function dayLabel(date: Date, now: Date): string {
  if (dayKey(date) === dayKey(now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey(date) === dayKey(yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

/**
 * Groups the change log by day (newest day first), then by item: creating, editing and publishing one item
 * in the same sitting becomes one row with three steps instead of three lines.
 */
export function groupChanges(changes: readonly ContentVersion[], now: Date): ChangeDay[] {
  // Steps saved at the very same moment (an import does this) keep their real order through the version number.
  const oldestFirst = [...changes].sort(
    (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.version - b.version,
  );
  const days = new Map<string, ChangeDay>();
  for (const change of oldestFirst) {
    const date = new Date(change.createdAt);
    const key = dayKey(date);
    let day = days.get(key);
    if (!day) {
      day = { key, label: dayLabel(date, now), rows: [] };
      days.set(key, day);
    }
    const rowKey = `${change.entryId}|${change.source}`;
    let row = day.rows.find((r) => r.key === rowKey);
    if (!row) {
      row = {
        key: rowKey,
        entryId: change.entryId,
        source: change.source,
        steps: [],
        at: change.createdAt,
      };
      day.rows.push(row);
    }
    const last = row.steps[row.steps.length - 1];
    if (last?.action === change.action) last.times += 1;
    else row.steps.push({ action: change.action, times: 1 });
    row.at = change.createdAt;
  }
  return [...days.values()]
    .map((day) => ({
      ...day,
      rows: [...day.rows].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
    }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

/** Keeps only the newest `max` rows (counted across days) and says how many were left out. */
export function limitRows(
  days: readonly ChangeDay[],
  max: number,
): { days: ChangeDay[]; hidden: number } {
  let left = max;
  const kept: ChangeDay[] = [];
  let hidden = 0;
  for (const day of days) {
    const rows = day.rows.slice(0, Math.max(left, 0));
    hidden += day.rows.length - rows.length;
    left -= rows.length;
    if (rows.length > 0) kept.push({ ...day, rows });
  }
  return { days: kept, hidden };
}
