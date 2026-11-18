// @vitest-environment jsdom
import type { ContentVersion } from '@portfolio/types';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { RecentChanges } from './components/RecentChanges';
import { dayLabel, groupChanges, limitRows } from './content/activity';

afterEach(cleanup);

const NOW = new Date(2026, 10, 18, 12, 0); // 18 November 2026, midday (local time, so the tests do not depend on the time zone)
let counter = 0;
const change = (
  entryId: string,
  action: ContentVersion['action'],
  at: Date,
  source: ContentVersion['source'] = 'dashboard',
): ContentVersion => {
  counter += 1;
  return {
    id: `v${String(counter)}`,
    entryId,
    version: counter,
    action,
    source,
    data: null,
    note: null,
    createdAt: at.toISOString(),
  };
};
const at = (day: number, hour: number, minute: number) => new Date(2026, 10, day, hour, minute);

// What the dashboard showed on 17 November: one item created, edited and published in a minute, plus a system import.
const SCREENSHOT = [
  change('phone', 'create', at(17, 21, 40), 'system'),
  change('phone', 'publish', at(17, 21, 40), 'system'),
  change('goals', 'create', at(17, 21, 40), 'system'),
  change('goals', 'publish', at(17, 21, 40), 'system'),
  change('intern', 'create', at(17, 22, 5)),
  change('intern', 'update', at(17, 22, 5)), // the same minute as the creation: the order must still be right
  change('intern', 'publish', at(17, 22, 6)),
].reverse(); // the server sends the newest first

describe('grouping the change log', () => {
  it('turns create, update and publish of one item into one row with the steps in order', () => {
    const days = groupChanges(SCREENSHOT, NOW);
    expect(days).toHaveLength(1);
    expect(days[0]?.label).toBe('Yesterday');
    expect(days[0]?.rows).toHaveLength(3); // 7 lines became 3 rows
    const intern = days[0]?.rows.find((r) => r.entryId === 'intern');
    expect(intern?.steps.map((s) => s.action)).toEqual(['create', 'update', 'publish']);
    expect(intern?.source).toBe('dashboard');
  });

  it('puts the newest row first, and the newest day first', () => {
    const days = groupChanges(
      [
        change('old', 'create', at(10, 9, 0)),
        change('mid', 'create', at(18, 8, 0)),
        change('new', 'create', at(18, 11, 0)),
      ],
      NOW,
    );
    expect(days.map((d) => d.label)).toEqual(['Today', 'Tue, Nov 10']);
    expect(days[0]?.rows.map((r) => r.entryId)).toEqual(['new', 'mid']);
  });

  it('keeps changes from different sources apart, and counts repeated edits once with a number', () => {
    const rows =
      groupChanges(
        [
          change('a', 'update', at(18, 9, 0)),
          change('a', 'update', at(18, 9, 1)),
          change('a', 'update', at(18, 9, 2)),
          change('a', 'update', at(18, 10, 0), 'mcp'),
        ],
        NOW,
      )[0]?.rows ?? [];
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.source === 'dashboard')?.steps).toEqual([
      { action: 'update', times: 3 },
    ]);
    expect(rows.find((r) => r.source === 'mcp')?.steps).toEqual([{ action: 'update', times: 1 }]);
  });

  it('does not merge the same item across two days', () => {
    const days = groupChanges(
      [change('a', 'create', at(17, 23, 59)), change('a', 'update', at(18, 0, 1))],
      NOW,
    );
    expect(days.map((d) => d.rows.length)).toEqual([1, 1]);
  });

  it('writes day names in plain words and adds the year only for another year', () => {
    expect(dayLabel(at(18, 1, 0), NOW)).toBe('Today');
    expect(dayLabel(at(17, 1, 0), NOW)).toBe('Yesterday');
    expect(dayLabel(at(10, 1, 0), NOW)).toBe('Tue, Nov 10');
    expect(dayLabel(new Date(2025, 11, 31), NOW)).toContain('2025');
  });

  it('keeps only the newest rows across days and says how many were left out', () => {
    const days = groupChanges(
      [
        change('a', 'create', at(18, 11, 0)),
        change('b', 'create', at(18, 10, 0)),
        change('c', 'create', at(17, 10, 0)),
        change('d', 'create', at(16, 10, 0)),
      ],
      NOW,
    );
    const limited = limitRows(days, 3);
    expect(limited.hidden).toBe(1);
    expect(limited.days.map((d) => d.rows.length)).toEqual([2, 1]);
    expect(limitRows(days, 99).hidden).toBe(0);
  });
});

const find = (id: string) =>
  ({
    intern: {
      title: 'Full-Stack Developer Intern',
      kind: 'Experience',
      to: '/content/experience/intern',
    },
    goals: { title: 'My goals', kind: 'About card', to: '/content/about/goals' },
    phone: { title: 'Phone', kind: 'Contact link', to: '/content/contact/phone' },
  })[id as 'intern' | 'goals' | 'phone'];

const show = (changes: ContentVersion[]) =>
  render(
    <MemoryRouter>
      <RecentChanges changes={changes} find={find} now={NOW} />
    </MemoryRouter>,
  );

describe('the Recent changes list', () => {
  it('shows a day heading, one row per item, the steps as words in order, and a link to open the item', () => {
    show(SCREENSHOT);
    expect(screen.getByRole('heading', { level: 3, name: 'Yesterday' })).toBeTruthy();
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(3);

    const intern = rows.find((row) => within(row).queryByText('Full-Stack Developer Intern'));
    expect(intern).toBeTruthy();
    const row = within(intern as HTMLElement);
    expect(
      row.getByRole('link', { name: 'Full-Stack Developer Intern' }).getAttribute('href'),
    ).toBe('/content/experience/intern');
    expect(row.getByText('Experience · Dashboard')).toBeTruthy();
    expect((intern as HTMLElement).querySelectorAll('.status-pill').length).toBe(3);
    expect(
      Array.from((intern as HTMLElement).querySelectorAll('.status-pill')).map(
        (p) => p.textContent,
      ),
    ).toEqual(['Created', 'Updated', 'Published']);
    expect(row.getByText(/Experience/).textContent).not.toContain('system');
  });

  it('says so when nothing changed yet, and when an item no longer exists', () => {
    const { unmount } = show([]);
    expect(screen.getByText('No changes yet.')).toBeTruthy();
    unmount();
    show([change('gone', 'trash', at(18, 9, 0))]);
    expect(screen.getByText('Removed item')).toBeTruthy();
    expect(screen.getByText('Moved to Trash')).toBeTruthy();
  });

  it('shows ten rows first and the rest on request', () => {
    const many = Array.from({ length: 23 }, (_, i) =>
      change(`x${String(i)}`, 'create', at(18, 9, i)),
    );
    show(many);
    expect(screen.getAllByRole('listitem')).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: 'Show 10 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(23);
    expect(screen.queryByRole('button', { name: /Show/ })).toBeNull();
  });
});
