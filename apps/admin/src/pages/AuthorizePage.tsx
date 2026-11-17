import { Button } from '@portfolio/ui';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { ApiError, adminFetch } from '../api/client';
import { useOAuthClient } from '../api/hooks';
import { navigation } from '../lib/navigate';

const SCOPE_TEXT: Record<string, string> = {
  'content:read': 'Read your projects, experience, skills and other content, including drafts.',
  'content:propose':
    'Suggest changes. Nothing is saved until you approve each suggestion, and approved changes become drafts that you publish yourself.',
};

/** Where you approve (or refuse) a new AI application. You arrive here from the AI application's sign-in. */
export function AuthorizePage() {
  const [params] = useSearchParams();
  const clientId = params.get('client_id');
  const redirectUri = params.get('redirect_uri');
  const challenge = params.get('code_challenge');
  const client = useOAuthClient(clientId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const scopes = (params.get('scope') ?? 'content:read content:propose')
    .split(' ')
    .filter((s) => s in SCOPE_TEXT);

  async function answer(approve: boolean) {
    if (!clientId || !redirectUri || !challenge) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await adminFetch<{ redirectTo: string }>('/api/oauth/authorize', {
        method: 'POST',
        body: {
          client_id: clientId,
          redirect_uri: redirectUri,
          code_challenge: challenge,
          scope: scopes.join(' '),
          ...(params.get('state') === null ? {} : { state: params.get('state') }),
          approve,
        },
      });
      navigation.goTo(result.redirectTo);
    } catch (error) {
      setProblem(
        error instanceof ApiError ? error.message : 'Something went wrong. Please try again.',
      );
      setBusy(false);
    }
  }

  if (!clientId || !redirectUri || !challenge)
    return (
      <p role="alert" className="mx-auto max-w-xl">
        This page opens from an AI application's sign-in, and the request is incomplete.
      </p>
    );
  if (client.isPending) return <p role="status">Loading…</p>;
  if (client.isError)
    return (
      <p role="alert" className="mx-auto max-w-xl">
        This request is not valid: the application is unknown or the link is damaged. Nothing was
        approved.
      </p>
    );

  return (
    <section aria-labelledby="authorize-title" className="mx-auto max-w-xl space-y-6">
      <h1 id="authorize-title" className="font-display text-2xl font-bold sm:text-3xl">
        Connect {client.data.clientName}?
      </h1>
      <p className="text-muted">
        An AI application called <strong>{client.data.clientName}</strong> wants to connect to your
        portfolio. After you answer, your browser returns to{' '}
        <strong dir="ltr">{client.data.redirectHosts.join(', ')}</strong>.
      </p>
      <div className="space-y-2 rounded-2xl border border-border p-5">
        <h2 className="font-medium">It will be able to:</h2>
        <ul className="list-disc space-y-1 ps-5 text-[0.95rem]">
          {scopes.map((scope) => (
            <li key={scope}>{SCOPE_TEXT[scope]}</li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          It can never publish, delete, upload files or see your password. You can disconnect it at
          any time on the AI assistant page.
        </p>
      </div>
      <p className="rounded-2xl border border-secondary/60 p-4 text-sm">
        Only approve this if you just started the connection yourself, and the address above is the
        one you expect.
      </p>
      {problem ? (
        <p role="alert" className="text-sm text-red-500 dark:text-red-400">
          {problem}
        </p>
      ) : null}
      <div className="flex gap-3">
        <Button
          disabled={busy}
          onClick={() => {
            void answer(true);
          }}
        >
          Approve
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            void answer(false);
          }}
        >
          Deny
        </Button>
      </div>
    </section>
  );
}
