import { Button } from '@portfolio/ui';
import { useState } from 'react';
import { useNotifications, useOpenNotification } from '../api/hooks';

const KIND: Record<string, string> = {
  deployment: 'Deployment',
  mcp: 'AI assistant',
  draft: 'Content',
  system: 'System',
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** What happened lately (publishing, uploads that were refused, password changes...). Opening one marks it read. Kept for 30 days. */
export function NotificationsPage() {
  const notifications = useNotifications();
  const open = useOpenNotification();
  const [expanded, setExpanded] = useState<string | null>(null);
  const items = notifications.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">Notifications</h1>
      <p className="text-muted">They disappear by themselves after 30 days.</p>
      {notifications.isPending ? <p role="status">Loading…</p> : null}
      {notifications.isError ? (
        <p role="alert">Could not load the notifications. Please try again.</p>
      ) : null}
      {notifications.data && items.length === 0 ? (
        <p className="rounded-2xl border border-border p-6 text-muted">
          Nothing new. Notifications appear here when something happens.
        </p>
      ) : null}
      <ul className="space-y-2">
        {items.map((item) => {
          const isOpen = expanded === item.id;
          return (
            <li key={item.id} className="rounded-xl border border-border">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => {
                  setExpanded(isOpen ? null : item.id);
                  if (item.readAt === null) open.mutate(item.id);
                }}
                className="flex w-full items-start gap-3 px-4 py-3 text-start"
              >
                <span
                  aria-hidden="true"
                  className={`mt-2 size-2 shrink-0 rounded-full ${item.readAt === null ? 'bg-primary' : 'bg-transparent'}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block ${item.readAt === null ? 'font-semibold' : ''}`}>
                    {item.title}
                    {item.readAt === null ? <span className="sr-only"> (unread)</span> : null}
                  </span>
                  <span className="block text-sm text-muted">
                    {KIND[item.kind] ?? item.kind} · {when(item.createdAt)}
                  </span>
                  {isOpen && item.body ? (
                    <span className="mt-2 block whitespace-pre-line text-sm">{item.body}</span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {notifications.hasNextPage ? (
        <Button
          variant="secondary"
          disabled={notifications.isFetchingNextPage}
          onClick={() => {
            void notifications.fetchNextPage();
          }}
        >
          Show older
        </Button>
      ) : null}
    </section>
  );
}
