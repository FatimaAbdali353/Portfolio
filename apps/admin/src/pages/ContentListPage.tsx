import type { ContentType } from '@portfolio/types';
import { Button } from '@portfolio/ui';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { AdminEntry } from '../api/client';
import { useEntries, useMoveToTrash, useReorder } from '../api/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { StateBadge } from '../components/StateBadge';
import { TYPES, typeFromSlug } from '../content/config';
import { describeEntry } from '../content/describe';

const when = (iso: string) =>
  new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });

export function ContentListPage() {
  const { slug } = useParams();
  const type = typeFromSlug(slug);
  if (!type) return <p role="alert">There is no such section.</p>;
  return <List key={type} type={type} />;
}

function List({ type }: { type: ContentType }) {
  const info = TYPES[type];
  const entries = useEntries(type);
  const categories = useEntries('skill_category');
  const trash = useMoveToTrash();
  const reorder = useReorder();
  const [doomed, setDoomed] = useState<AdminEntry | null>(null);
  const categoryName = (id: string) => {
    const found = categories.data?.find((c) => c.id === id);
    return found ? describeEntry(found).title : '';
  };
  // Sections the website shows in the owner's own order keep that order here; the others show what changed last.
  const rows = info.orderable
    ? [...(entries.data ?? [])]
    : [...(entries.data ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const move = (from: number, to: number) => {
    const ids = rows.map((row) => row.id);
    const [item] = ids.splice(from, 1);
    if (item === undefined) return;
    ids.splice(to, 0, item);
    reorder.mutate(ids);
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{info.plural}</h1>
        <Button asChild>
          <Link to={`/content/${info.slug}/new`}>
            <Plus aria-hidden="true" className="size-4" /> New {info.singular}
          </Link>
        </Button>
      </div>
      {entries.isPending ? <p role="status">Loading…</p> : null}
      {entries.isError ? <p role="alert">Could not load the list. Please try again.</p> : null}
      {info.orderable && rows.length > 1 ? (
        <p className="text-sm text-muted">
          The website shows these in this order. Use the arrows to change it.
        </p>
      ) : null}
      {reorder.isError ? <p role="alert">Could not save the new order. Please try again.</p> : null}
      {entries.data && rows.length === 0 ? (
        <p className="rounded-2xl border border-border p-6 text-muted">
          Nothing here yet. Use “New {info.singular}” to add the first one.
        </p>
      ) : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-start text-sm">
            <caption className="sr-only">{info.plural}</caption>
            <thead className="bg-surface text-muted">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Name
                </th>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  State
                </th>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Translations
                </th>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Updated
                </th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry, index) => {
                const { title, subtitle } = describeEntry(entry, categoryName);
                return (
                  <tr key={entry.id} className="border-t border-border">
                    <th scope="row" className="px-4 py-3 text-start font-normal">
                      <Link
                        to={`/content/${info.slug}/${entry.id}`}
                        className="font-medium hover:underline"
                      >
                        {title}
                      </Link>
                      {subtitle ? <span className="block text-muted">{subtitle}</span> : null}
                    </th>
                    <td className="px-4 py-3">
                      <StateBadge state={entry.state} />
                    </td>
                    <td className="px-4 py-3">
                      {entry.missingTranslations.length === 0 ? (
                        <span className="text-muted">Complete</span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">
                          {entry.missingTranslations.length} missing
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{when(entry.updatedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-end">
                      {info.orderable ? (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={index === 0 || reorder.isPending}
                            onClick={() => {
                              move(index, index - 1);
                            }}
                            aria-label={`Move ${title} up`}
                          >
                            <ArrowUp aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={index === rows.length - 1 || reorder.isPending}
                            onClick={() => {
                              move(index, index + 1);
                            }}
                            aria-label={`Move ${title} down`}
                          >
                            <ArrowDown aria-hidden="true" />
                          </Button>
                        </>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDoomed(entry);
                        }}
                        aria-label={`Move ${title} to Trash`}
                      >
                        Trash
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      <ConfirmDialog
        open={doomed !== null}
        title="Move to Trash?"
        description={
          doomed
            ? `“${describeEntry(doomed).title}” disappears from the website at the next refresh. You can restore it from the Trash page.`
            : ''
        }
        confirmLabel="Move to Trash"
        busy={trash.isPending}
        onConfirm={() => {
          if (doomed)
            trash.mutate(doomed.id, {
              onSettled: () => {
                setDoomed(null);
              },
            });
        }}
        onCancel={() => {
          setDoomed(null);
        }}
      />
    </section>
  );
}
