import type { ContentType } from '@portfolio/types';
import { Button } from '@portfolio/ui';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router';
import { ApiError } from '../api/client';
import type { AdminEntry } from '../api/client';
import { useEntries, useMoveToTrash, usePublish, useSaveDraft } from '../api/hooks';
import { CertificateFiles } from '../components/CertificateFiles';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CvFile } from '../components/CvFile';
import { FieldRenderer } from '../components/Fields';
import { HistoryPanel } from '../components/HistoryPanel';
import { ScreenshotsField } from '../components/ScreenshotsField';
import { StateBadge } from '../components/StateBadge';
import type { Data } from '../content/config';
import { SETTING_INFO, TYPES, typeFromSlug } from '../content/config';
import { describeEntry } from '../content/describe';
import { buildPayload } from '../content/payload';

/** The edit page for any item. It finds the item from the address, then hands over to the form. */
export function EditorPage() {
  const { slug, id, key } = useParams();
  const type: ContentType | undefined = key ? 'site_setting' : typeFromSlug(slug);
  if (!type) return <p role="alert">There is no such section.</p>;
  return <Loader type={type} id={id} settingKey={key} />;
}

function Loader({
  type,
  id,
  settingKey,
}: {
  type: ContentType;
  id: string | undefined;
  settingKey: string | undefined;
}) {
  const entries = useEntries(type);
  if (entries.isPending) return <p role="status">Loading…</p>;
  if (entries.isError) return <p role="alert">Could not load this. Please try again.</p>;
  const entry = settingKey
    ? entries.data.find((e) => (e.draft ?? e.published)?.['key'] === settingKey)
    : id && id !== 'new'
      ? entries.data.find((e) => e.id === id)
      : undefined;
  if (id && id !== 'new' && !entry)
    return <p role="alert">This item was not found. It may be in the Trash.</p>;
  if (settingKey && !(settingKey in SETTING_INFO))
    return <p role="alert">There is no such setting.</p>;
  return (
    <EntryForm key={entry?.id ?? 'new'} type={type} entry={entry ?? null} settingKey={settingKey} />
  );
}

const idsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

function startingData(
  type: ContentType,
  entry: AdminEntry | null,
  settingKey: string | undefined,
): Data {
  if (entry) return structuredClone(entry.draft ?? entry.published ?? {});
  const blank = TYPES[type].blank();
  if (type !== 'site_setting' || !settingKey) return blank;
  const info = SETTING_INFO[settingKey as keyof typeof SETTING_INFO];
  if (info.kind === 'file') return { key: settingKey };
  if (info.kind === 'maintenance')
    return { key: settingKey, enabled: false, value: { en: '', ar: '' } };
  return info.kind === 'localizedList'
    ? { key: settingKey, values: [{ en: '', ar: '' }] }
    : { key: settingKey, value: { en: '', ar: '' } };
}

function EntryForm({
  type,
  entry,
  settingKey,
}: {
  type: ContentType;
  entry: AdminEntry | null;
  settingKey: string | undefined;
}) {
  const info = TYPES[type];
  const navigate = useNavigate();
  const save = useSaveDraft();
  const publish = usePublish();
  const trash = useMoveToTrash();
  const [data, setData] = useState<Data>(() => startingData(type, entry, settingKey));
  const [entryId, setEntryId] = useState<string | null>(entry?.id ?? null);
  const fields = useMemo(() => info.fields(data), [info, data]);
  const payload = useMemo(() => buildPayload(fields, data), [fields, data]);
  const [saved, setSaved] = useState(() => JSON.stringify(buildPayload(info.fields(data), data)));
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const arrivedWith = (useLocation().state as { notice?: string } | null)?.notice ?? null;
  const [message, setMessage] = useState<string | null>(arrivedWith);
  const live = useEntries(type);
  const current = entryId ? live.data?.find((e) => e.id === entryId) : undefined;
  const state = current?.state ?? entry?.state ?? null;
  const [askTrash, setAskTrash] = useState(false);
  const [askMaintenance, setAskMaintenance] = useState(false);

  const dirty = JSON.stringify(payload) !== saved;
  const busy = save.isPending || publish.isPending;
  const backTo = type === 'site_setting' ? '/settings' : `/content/${info.slug}`;
  const heading =
    entryId || settingKey
      ? describeEntry({ type, draft: payload, published: null }).title
      : `New ${info.singular}`;

  // Leaving with unsaved changes asks first (inside the app and when closing the tab).
  const blocker = useBlocker(dirty && !busy);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [dirty]);

  function fail(error: unknown) {
    if (error instanceof ApiError) {
      setErrors(error.fieldErrors);
      setProblem(error.message);
    } else setProblem('Something went wrong. Please try again.');
  }

  /** Saves the draft. Returns the item's id, or null when the server refused. */
  async function saveDraft(): Promise<{ id: string; created: boolean } | null> {
    setErrors({});
    setProblem(null);
    setMessage(null);
    try {
      const result = await save.mutateAsync({ id: entryId, type, data: payload });
      const created = entryId === null;
      setEntryId(result.id);
      setSaved(JSON.stringify(payload));
      return { id: result.id, created };
    } catch (error) {
      fail(error);
      return null;
    }
  }

  /** A new item moves to its own address (and the page starts afresh there, so the note travels along); anything else just shows the note. */
  async function finish(notice: string, created: boolean, id: string) {
    if (created && type !== 'site_setting') {
      await navigate(`/content/${info.slug}/${id}`, { replace: true, state: { notice } });
    } else setMessage(notice);
  }

  async function onSave() {
    const result = await saveDraft();
    if (result)
      await finish(
        'Draft saved. Visitors do not see it until you publish.',
        result.created,
        result.id,
      );
  }

  async function onPublish(confirmed = false) {
    // Turning maintenance mode on hides the whole website, so it is confirmed first.
    if (settingKey === 'maintenance' && payload['enabled'] === true && !confirmed) {
      setAskMaintenance(true);
      return;
    }
    const result = dirty || !entryId ? await saveDraft() : { id: entryId, created: false };
    if (!result) return;
    try {
      await publish.mutateAsync(result.id);
      await finish(
        'Published. Visitors see the new version within about a minute.',
        result.created,
        result.id,
      );
    } catch (error) {
      fail(error);
      // The draft itself was saved; a new item still moves to its own address so a second try edits it instead of adding another.
      if (result.created && type !== 'site_setting') {
        await navigate(`/content/${info.slug}/${result.id}`, { replace: true });
      }
    }
  }

  async function onTrash() {
    if (!entryId) return;
    setAskTrash(false);
    try {
      await trash.mutateAsync(entryId);
      await navigate(backTo);
    } catch (error) {
      fail(error);
    }
  }

  const nothingToPublish = state === 'published' && !dirty;
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void onSave();
      }}
      className="mx-auto max-w-4xl space-y-8 pb-28"
    >
      <div className="space-y-3">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to {info.plural.toLowerCase()}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{heading}</h1>
          {state ? (
            <StateBadge state={state} />
          ) : (
            <span className="text-sm text-muted">Not saved yet</span>
          )}
        </div>
      </div>

      {problem ? (
        <div role="alert" className="rounded-2xl border border-red-500/60 p-4 text-sm">
          <p className="font-medium">{problem}</p>
          {Object.keys(errors).length > 0 ? (
            <ul className="mt-2 list-disc ps-5">
              {Object.entries(errors).map(([name, list]) => (
                <li key={name}>
                  {name}: {list.join(', ')}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {message ? (
        <p role="status" className="rounded-2xl border border-border p-4 text-sm">
          {message}
        </p>
      ) : null}

      <div className="space-y-6">
        {fields.map((field) => (
          <FieldRenderer
            key={field.name}
            field={field}
            value={data[field.name]}
            errors={errors[field.name] ?? []}
            onChange={(value) => {
              setData((current) => ({ ...current, [field.name]: value }));
            }}
          />
        ))}
      </div>

      {type === 'project' ? (
        <ScreenshotsField
          entryId={entryId}
          ids={idsOf(data['screenshotIds'])}
          setIds={(update) => {
            setData((current) => ({
              ...current,
              screenshotIds: update(idsOf(current['screenshotIds'])),
            }));
          }}
        />
      ) : null}
      {type === 'certificate' ? (
        <CertificateFiles
          entryId={entryId}
          uploadId={typeof data['uploadId'] === 'string' ? data['uploadId'] : undefined}
          setUploadId={(id) => {
            setData((current) => ({ ...current, uploadId: id }));
          }}
        />
      ) : null}

      {type === 'site_setting' && settingKey === 'cv' ? (
        <CvFile
          entryId={entryId}
          uploadId={typeof data['uploadId'] === 'string' ? data['uploadId'] : undefined}
          setUploadId={(id) => {
            setData((current) => ({ ...current, uploadId: id }));
          }}
        />
      ) : null}

      <HistoryPanel
        entryId={entryId}
        onRestored={(restored, version) => {
          const next = structuredClone(restored.draft ?? restored.published ?? {});
          setData(next);
          setSaved(JSON.stringify(buildPayload(info.fields(next), next)));
          setErrors({});
          setProblem(null);
          setMessage(
            `Version ${String(version)} is now your draft. Publish it when you want it on the website.`,
          );
        }}
      />

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 py-3 backdrop-blur lg:start-64">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy || (!dirty && entryId !== null)}>
            Save draft
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void onPublish();
            }}
            disabled={busy || nothingToPublish}
          >
            {dirty ? 'Save and publish' : 'Publish'}
          </Button>
          {entryId && type !== 'site_setting' ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setAskTrash(true);
              }}
              disabled={busy}
            >
              Move to Trash
            </Button>
          ) : null}
          <span className="text-sm text-muted" role="status">
            {dirty ? 'You have unsaved changes.' : entryId ? 'All changes are saved.' : ''}
          </span>
        </div>
      </div>

      <ConfirmDialog
        open={askMaintenance}
        title="Turn on maintenance mode?"
        description="Visitors will see the maintenance page instead of your website until you turn it off again. This dashboard keeps working."
        confirmLabel="Turn on and publish"
        onConfirm={() => {
          setAskMaintenance(false);
          void onPublish(true);
        }}
        onCancel={() => {
          setAskMaintenance(false);
        }}
      />
      <ConfirmDialog
        open={askTrash}
        title="Move to Trash?"
        description="It disappears from the website at the next refresh. You can restore it from the Trash page."
        confirmLabel="Move to Trash"
        onConfirm={() => {
          void onTrash();
        }}
        onCancel={() => {
          setAskTrash(false);
        }}
        busy={trash.isPending}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        description="Your changes on this page have not been saved."
        confirmLabel="Leave"
        onConfirm={() => {
          blocker.proceed?.();
        }}
        onCancel={() => {
          blocker.reset?.();
        }}
      />
    </form>
  );
}
