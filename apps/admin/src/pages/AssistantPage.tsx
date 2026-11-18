import type { ProposalRecord } from '@portfolio/types';
import { Button } from '@portfolio/ui';
import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ApiError, apiBase } from '../api/client';
import { useConnections, useDecideProposal, useDisconnect, useProposals } from '../api/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TYPES } from '../content/config';
import { describeEntry } from '../content/describe';

const when = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** The address an AI application connects to. In development the API runs on port 8787. */
export const mcpAddress = (): string => `${apiBase() || 'http://localhost:8787'}/mcp`;

function ChangeLine({ change }: { change: ProposalRecord['changes'][number] }) {
  const info = TYPES[change.type];
  const name = describeEntry({ type: change.type, draft: change.data, published: null }).title;
  return (
    <li>
      <span className="font-medium">
        {change.action === 'create' ? 'Add' : 'Change'} {info.singular}
      </span>
      : {name}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Show the data</summary>
        <pre
          dir="ltr"
          className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-surface p-3 text-xs"
        >
          {JSON.stringify(change.data, null, 2)}
        </pre>
      </details>
    </li>
  );
}

/**
 * The AI assistant page: how to connect one, the suggestions waiting for you (approving saves DRAFTS only, you still publish),
 * earlier decisions, and the applications that are connected (which you can disconnect at any time).
 */
export function AssistantPage() {
  const pending = useProposals('pending');
  const decided = useProposals();
  const connections = useConnections();
  const decide = useDecideProposal();
  const disconnect = useDisconnect();
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    links: { to: string; label: string }[];
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<{ clientId: string; name: string } | null>(null);
  const past = (decided.data ?? []).filter((p) => p.decision !== 'pending');

  async function act(proposal: ProposalRecord, decision: 'approve' | 'reject') {
    setProblem(null);
    setMessage(null);
    try {
      const result = await decide.mutateAsync({ id: proposal.id, decision });
      if (decision === 'reject') setMessage({ text: 'Rejected. Nothing was changed.', links: [] });
      else
        setMessage({
          text: `Approved. ${String(result.result?.applied.length ?? 0)} draft(s) saved. They are not public until you publish them.${result.error ? ` Problem: ${result.error}` : ''}`,
          links: (result.result?.applied ?? []).map((a) => {
            const type = a.type as keyof typeof TYPES;
            return {
              to: type === 'site_setting' ? '/settings' : `/content/${TYPES[type].slug}/${a.id}`,
              label: `Open the ${TYPES[type].singular}`,
            };
          }),
        });
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.code === 'validation_failed'
          ? `${error.message} (${((error.details as { problems?: string[] } | undefined)?.problems ?? []).join('; ')})`
          : error instanceof ApiError
            ? error.message
            : 'Something went wrong. Please try again.',
      );
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(mcpAddress());
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mx-auto max-w-4xl space-y-10">
      <h1 className="font-display text-2xl font-bold sm:text-3xl">AI assistant</h1>

      <section aria-labelledby="connect" className="space-y-3">
        <h2 id="connect" className="font-display text-xl font-semibold">
          Connect an AI assistant
        </h2>
        <p className="text-muted">
          An assistant such as Claude can read your content and suggest changes. It can never
          publish, delete or upload anything, and nothing it suggests happens until you approve it
          here.
        </p>
        <ol className="list-decimal space-y-1 ps-5 text-[0.95rem]">
          <li>In your AI application, add a remote MCP server with this address:</li>
          <li>
            It opens this dashboard and asks your permission. Approve only connections you started.
          </li>
          <li>
            Its suggestions appear below. Approved ones become drafts that you publish yourself.
          </li>
        </ol>
        <div className="flex flex-wrap items-center gap-3">
          <code dir="ltr" className="rounded-xl border border-border bg-surface px-4 py-2 text-sm">
            {mcpAddress()}
          </code>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void copy();
            }}
          >
            <Copy aria-hidden="true" className="size-4" /> {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </section>

      {problem ? (
        <p role="alert" className="rounded-2xl border border-red-500/60 p-4 text-sm">
          {problem}
        </p>
      ) : null}
      {message ? (
        <div role="status" className="space-y-2 rounded-2xl border border-border p-4 text-sm">
          <p>{message.text}</p>
          {message.links.length > 0 ? (
            <ul className="flex flex-wrap gap-x-4">
              {message.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="underline underline-offset-4">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <section aria-labelledby="waiting" className="space-y-3">
        <h2 id="waiting" className="font-display text-xl font-semibold">
          Waiting for you
        </h2>
        {pending.isPending ? <p role="status">Loading…</p> : null}
        {pending.isError ? (
          <p role="alert">Could not load the suggestions. Please try again.</p>
        ) : null}
        {pending.data?.length === 0 ? (
          <p className="rounded-2xl border border-border p-6 text-muted">
            No suggestions are waiting.
          </p>
        ) : null}
        <ul className="space-y-4">
          {pending.data?.map((proposal) => (
            <li key={proposal.id} className="space-y-3 rounded-2xl border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold">{proposal.summary}</h3>
                  <p className="text-sm text-muted">
                    {when(proposal.createdAt)} · {String(proposal.changes.length)} change
                    {proposal.changes.length === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={decide.isPending}
                    onClick={() => {
                      void act(proposal, 'approve');
                    }}
                    aria-label={`Approve: ${proposal.summary}`}
                  >
                    <Check aria-hidden="true" className="size-4" /> Approve as drafts
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={decide.isPending}
                    onClick={() => {
                      void act(proposal, 'reject');
                    }}
                    aria-label={`Reject: ${proposal.summary}`}
                  >
                    <X aria-hidden="true" className="size-4" /> Reject
                  </Button>
                </div>
              </div>
              <ul className="list-disc space-y-2 ps-5">
                {proposal.changes.map((change, index) => (
                  <ChangeLine key={index} change={change} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="connected" className="space-y-3">
        <h2 id="connected" className="font-display text-xl font-semibold">
          Connected applications
        </h2>
        {connections.data?.length === 0 ? (
          <p className="text-muted">No application is connected.</p>
        ) : null}
        <ul className="space-y-2">
          {connections.data?.map((c) => (
            <li
              key={c.clientId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3"
            >
              <span>
                <span className="font-medium">{c.clientName}</span>
                <span className="block text-sm text-muted">
                  Connected {when(c.connectedAt)} ·{' '}
                  {c.lastUsedAt ? `last used ${when(c.lastUsedAt)}` : 'not used yet'}
                </span>
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setLeaving({ clientId: c.clientId, name: c.clientName });
                }}
                aria-label={`Disconnect ${c.clientName}`}
              >
                Disconnect
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="past" className="space-y-3">
        <h2 id="past" className="font-display text-xl font-semibold">
          Earlier suggestions
        </h2>
        {past.length === 0 ? (
          <p className="text-muted">Nothing decided yet. Suggestions are kept for 90 days.</p>
        ) : null}
        <ul className="space-y-2">
          {past.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 text-sm"
            >
              <span>
                {p.summary}
                {p.error ? (
                  <span className="block text-red-500 dark:text-red-400">Problem: {p.error}</span>
                ) : null}
              </span>
              <span
                className="status-pill"
                data-status={p.decision === 'approved' ? 'completed' : 'failed'}
              >
                {p.decision === 'approved' ? 'Approved' : 'Rejected'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={leaving !== null}
        title="Disconnect this application?"
        description={`“${leaving?.name ?? ''}” stops working immediately. You can connect it again later.`}
        confirmLabel="Disconnect"
        busy={disconnect.isPending}
        onConfirm={() => {
          if (leaving)
            disconnect.mutate(leaving.clientId, {
              onSettled: () => {
                setLeaving(null);
              },
            });
        }}
        onCancel={() => {
          setLeaving(null);
        }}
      />
    </section>
  );
}
