import { Link } from 'react-router';
import { useActivity, useEntries, useProposals, useTrash } from '../api/hooks';
import { RecentChanges } from '../components/RecentChanges';
import { StateBadge } from '../components/StateBadge';
import { MENU_TYPES, TYPES } from '../content/config';
import { describeEntry, entryPath } from '../content/describe';

const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** The home screen: how much of each kind there is, what still needs attention, and what changed lately. */
export function DashboardPage() {
  const entries = useEntries();
  const activity = useActivity();
  const trash = useTrash();
  const waiting = useProposals('pending');
  const all = entries.data ?? [];
  const attention = all.filter((e) => e.state !== 'published' || e.missingTranslations.length > 0);
  // Items in the Trash still appear in the change log (as what they were), so they are looked up too.
  const inTrash = new Set((trash.data ?? []).map((e) => e.id));
  const byId = new Map([...(trash.data ?? []), ...all].map((e) => [e.id, e]));

  return (
    <section className="mx-auto max-w-5xl space-y-10">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">Dashboard</h1>
      {all.some(
        (e) =>
          e.type === 'site_setting' &&
          e.published?.['key'] === 'maintenance' &&
          e.published['enabled'] === true,
      ) ? (
        <p role="status" className="rounded-2xl border-2 border-secondary p-4">
          <strong>Maintenance mode is on.</strong> Visitors see the maintenance page instead of your
          website.{' '}
          <Link to="/settings/maintenance" className="underline underline-offset-4">
            Turn it off
          </Link>
        </p>
      ) : null}
      {waiting.data && waiting.data.length > 0 ? (
        <p role="status" className="rounded-2xl border-2 border-primary p-4">
          <strong>
            {waiting.data.length} AI suggestion{waiting.data.length === 1 ? '' : 's'} waiting for
            you.
          </strong>{' '}
          <Link to="/assistant" className="underline underline-offset-4">
            Review {waiting.data.length === 1 ? 'it' : 'them'}
          </Link>
        </p>
      ) : null}
      {entries.isPending ? <p role="status">Loading…</p> : null}
      {entries.isError ? <p role="alert">Could not load your content. Please try again.</p> : null}

      {entries.data ? (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MENU_TYPES.map((type) => {
              const items = all.filter((e) => e.type === type);
              const waiting = items.filter((e) => e.state !== 'published').length;
              return (
                <li key={type}>
                  <Link
                    to={`/content/${TYPES[type].slug}`}
                    className="fx-card block space-y-1 rounded-2xl p-5"
                  >
                    <span className="block text-sm text-muted">{TYPES[type].plural}</span>
                    <span className="block font-display text-3xl font-bold">{items.length}</span>
                    <span className="block text-sm text-muted">
                      {waiting > 0 ? `${String(waiting)} not published` : 'All published'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <section aria-labelledby="attention" className="space-y-3">
            <h2 id="attention" className="font-display text-xl font-semibold">
              Needs attention
            </h2>
            {attention.length === 0 ? (
              <p className="text-muted">Everything is published and translated.</p>
            ) : (
              <ul className="space-y-2">
                {attention.map((entry) => {
                  const { title } = describeEntry(entry);
                  const link = entryPath(entry);
                  return (
                    <li
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
                    >
                      <Link to={link} className="font-medium hover:underline">
                        {title} <span className="text-muted">({TYPES[entry.type].singular})</span>
                      </Link>
                      <span className="flex items-center gap-3 text-sm">
                        {entry.missingTranslations.length > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400">
                            {entry.missingTranslations.length} missing translation
                            {entry.missingTranslations.length === 1 ? '' : 's'}
                          </span>
                        ) : null}
                        <StateBadge state={entry.state} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : null}

      <section aria-labelledby="recent" className="space-y-3">
        <h2 id="recent" className="font-display text-xl font-semibold">
          Recent changes
        </h2>
        <RecentChanges
          changes={activity.data ?? []}
          find={(id) => {
            const entry = byId.get(id);
            if (!entry) return undefined;
            return {
              title: describeEntry(entry).title,
              kind: capitalized(TYPES[entry.type].singular),
              to: entryPath(entry, inTrash.has(id)),
            };
          }}
        />
      </section>
    </section>
  );
}
