import type { DeploymentEnvironment, DeploymentRecord } from '@portfolio/types';
import { DEPLOYMENT_ENVIRONMENTS, ROLLBACK_CONFIRMATION } from '@portfolio/types';
import { Button, cn } from '@portfolio/ui';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { ApiError } from '../api/client';
import { useDeployments, useRollback, useSyncDeployments } from '../api/hooks';
import { ConfirmDialog } from '../components/ConfirmDialog';

const NAMES: Record<DeploymentEnvironment, string> = {
  dev: 'Development',
  uat: 'Testing (UAT)',
  main: 'Production',
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('en', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Vercel's state as a colored pill (the word is always written). */
function statusLook(status: string): { label: string; status: string } {
  switch (status) {
    case 'READY':
      return { label: 'Live build', status: 'completed' };
    case 'ERROR':
      return { label: 'Failed', status: 'failed' };
    case 'BUILDING':
    case 'QUEUED':
    case 'INITIALIZING':
      return { label: status.charAt(0) + status.slice(1).toLowerCase(), status: 'in_progress' };
    default:
      return { label: status.charAt(0) + status.slice(1).toLowerCase(), status: 'planned' };
  }
}

/**
 * The website versions Vercel built, per environment. Production versions that built successfully can be rolled back to:
 * this changes which version of the website visitors get (not your content) and needs the word ROLLBACK typed first.
 */
export function DeploymentsPage() {
  const [environment, setEnvironment] = useState<DeploymentEnvironment>('main');
  const deployments = useDeployments(environment);
  const sync = useSyncDeployments();
  const rollback = useRollback();
  const [target, setTarget] = useState<DeploymentRecord | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const data = deployments.data;

  const explain = (error: unknown) =>
    error instanceof ApiError
      ? error.code === 'deployments_disabled'
        ? 'The Vercel connection is not set up yet. Add VERCEL_TOKEN, VERCEL_TEAM_ID and WEBSITE_PROJECT_ID to the API settings (see the deployments section of docs/admin.md).'
        : error.message
      : 'Something went wrong. Please try again.';

  async function doSync() {
    setProblem(null);
    setMessage(null);
    try {
      const result = await sync.mutateAsync();
      setMessage(`Updated from Vercel (${String(result.synced)} versions).`);
    } catch (error) {
      setProblem(explain(error));
    }
  }

  async function doRollback() {
    const chosen = target;
    setTarget(null);
    if (!chosen) return;
    setProblem(null);
    setMessage(null);
    try {
      await rollback.mutateAsync(chosen.id);
      setMessage(
        `Production now serves version ${chosen.commitSha.slice(0, 7)}. It can take a few seconds to reach everyone.`,
      );
    } catch (error) {
      setProblem(explain(error));
    }
  }

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Deployments</h1>
        <Button
          variant="secondary"
          onClick={() => {
            void doSync();
          }}
          disabled={sync.isPending}
        >
          <RefreshCw aria-hidden="true" className="size-4" /> Refresh from Vercel
        </Button>
      </div>
      <p className="text-muted">
        The versions of your website that Vercel built. They are kept for 30 days.
      </p>

      <ul aria-label="Environment" className="flex flex-wrap gap-2">
        {DEPLOYMENT_ENVIRONMENTS.map((env) => (
          <li key={env}>
            <button
              type="button"
              aria-pressed={environment === env}
              onClick={() => {
                setEnvironment(env);
              }}
              className={cn(
                'rounded-full border-2 px-4 py-1.5 text-sm font-medium',
                environment === env ? 'fx-neon' : 'fx-lit fx-lit-border text-foreground',
              )}
            >
              {NAMES[env]}
            </button>
          </li>
        ))}
      </ul>

      {problem ? (
        <p role="alert" className="rounded-2xl border border-red-500/60 p-4 text-sm">
          {problem}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="rounded-2xl border border-border p-4 text-sm">
          {message}
        </p>
      ) : null}
      {deployments.isPending ? <p role="status">Loading…</p> : null}
      {deployments.isError ? (
        <p role="alert">Could not load the versions. Please try again.</p>
      ) : null}
      {data && !data.configured ? (
        <p className="rounded-2xl border border-border p-4 text-sm text-muted">
          The Vercel connection is not set up yet, so only versions reported by the webhook appear
          here. “Refresh from Vercel” and rollback need it.
        </p>
      ) : null}
      {data?.items.length === 0 ? (
        <p className="rounded-2xl border border-border p-6 text-muted">
          No versions yet. Use “Refresh from Vercel”.
        </p>
      ) : null}

      {data && data.items.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table role="table" className="w-full text-start text-sm max-md:block">
            <caption className="sr-only">{NAMES[environment]} versions</caption>
            <thead role="rowgroup" className="bg-surface text-muted max-md:sr-only">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Version
                </th>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-start font-medium">
                  Built
                </th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-md:block">
              {data.items.map((item) => {
                const look = statusLook(item.status);
                const live = item.vercelDeploymentId === data.currentProductionId;
                const canRollback =
                  environment === 'main' && item.status === 'READY' && !live && data.configured;
                return (
                  <tr
                    key={item.id}
                    role="row"
                    className="border-t border-border max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:px-4 max-md:py-3"
                  >
                    <th
                      scope="row"
                      role="rowheader"
                      className="px-4 py-3 text-start font-normal max-md:col-span-2 max-md:p-0"
                    >
                      <span className="font-medium">{item.commitMessage || '(no message)'}</span>
                      <span className="block font-mono text-xs text-muted">
                        {item.commitSha.slice(0, 7)} · {item.branch}
                      </span>
                    </th>
                    <td role="cell" className="px-4 py-3 max-md:p-0">
                      <span className="status-pill" data-status={look.status}>
                        {look.label}
                      </span>
                      {live ? (
                        <span className="ms-2 font-medium text-secondary">
                          Serving visitors now
                        </span>
                      ) : null}
                    </td>
                    <td
                      role="cell"
                      className="whitespace-nowrap px-4 py-3 text-muted max-md:p-0 max-md:text-end"
                    >
                      {when(item.deployedAt)}
                    </td>
                    <td
                      role="cell"
                      className="whitespace-nowrap px-4 py-3 text-end max-md:col-span-2 max-md:p-0 max-md:text-start max-md:empty:hidden"
                    >
                      {canRollback ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="whitespace-nowrap"
                          onClick={() => {
                            setTarget(item);
                          }}
                          aria-label={`Roll back to version ${item.commitSha.slice(0, 7)}`}
                        >
                          Roll back to this
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <ConfirmDialog
        open={target !== null}
        title="Roll production back?"
        description={`Visitors will get version ${target?.commitSha.slice(0, 7) ?? ''} of the website straight away: “${target?.commitMessage ?? ''}”. Your content (projects, texts, images) is not changed, only the website's code. You can roll forward again from this page.`}
        confirmLabel="Roll back production"
        typeToConfirm={ROLLBACK_CONFIRMATION}
        busy={rollback.isPending}
        onConfirm={() => {
          void doRollback();
        }}
        onCancel={() => {
          setTarget(null);
        }}
      />
    </section>
  );
}
