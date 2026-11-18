import { SITE_SETTING_KEYS } from '@portfolio/types';
import { Link } from 'react-router';
import { useEntries } from '../api/hooks';
import { StateBadge } from '../components/StateBadge';
import { SETTING_INFO } from '../content/config';

/** The site settings (name, intro, story, job titles...). Each one is edited like any other item. */
export function SettingsPage() {
  const entries = useEntries('site_setting');
  return (
    <section className="mx-auto max-w-4xl space-y-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">Settings</h1>
      {entries.isPending ? <p role="status">Loading…</p> : null}
      {entries.isError ? <p role="alert">Could not load the settings. Please try again.</p> : null}
      {entries.data ? (
        <ul className="grid gap-4 sm:grid-cols-2">
          {SITE_SETTING_KEYS.map((key) => {
            const entry = entries.data.find((e) => (e.draft ?? e.published)?.['key'] === key);
            const info = SETTING_INFO[key];
            return (
              <li key={key}>
                <Link
                  to={`/settings/${key}`}
                  className="fx-card block h-full space-y-2 rounded-2xl p-5"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-lg font-semibold">{info.label}</span>
                    {entry ? (
                      <StateBadge state={entry.state} />
                    ) : (
                      <span className="status-pill" data-status="planned">
                        Not set
                      </span>
                    )}
                  </span>
                  <span className="block text-sm text-muted">{info.help}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
