import type { DeploymentEnvironment } from '@portfolio/types';
import { z } from 'zod';

/** One website version as Vercel describes it (only the parts the dashboard needs). */
export interface VercelDeployment {
  id: string;
  branch: string;
  sha: string;
  message: string;
  /** READY, ERROR, BUILDING, QUEUED, CANCELED... */
  status: string;
  /** Milliseconds since 1970. */
  createdAt: number;
  target: string | null;
}

export interface VercelClient {
  listDeployments(limit: number): Promise<VercelDeployment[]>;
  /** The deployment that currently serves production traffic, if known. */
  productionDeploymentId(): Promise<string | null>;
  /** Points production traffic at an earlier deployment. */
  rollback(deploymentId: string, description: string): Promise<void>;
}

const item = z
  .object({
    id: z.string().optional(),
    uid: z.string().optional(),
    state: z.string().optional(),
    readyState: z.string().optional(),
    created: z.number().optional(),
    createdAt: z.number().optional(),
    target: z.string().nullable().optional(),
    meta: z
      .object({
        githubCommitRef: z.string().optional(),
        githubCommitSha: z.string().optional(),
        githubCommitMessage: z.string().optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

/** First line of the commit message, shortened. */
export const firstLine = (text: string): string => (text.split('\n')[0] ?? '').trim().slice(0, 200);

/** Reads Vercel's list answer. Entries that are not git deployments (no id, branch or commit) are skipped. */
export function parseVercelDeployments(payload: unknown): VercelDeployment[] {
  const list = z.object({ deployments: z.array(z.unknown()) }).safeParse(payload);
  if (!list.success) return [];
  const result: VercelDeployment[] = [];
  for (const raw of list.data.deployments) {
    const parsed = item.safeParse(raw);
    if (!parsed.success) continue;
    const d = parsed.data;
    const id = d.id ?? d.uid;
    const branch = d.meta?.githubCommitRef;
    const sha = d.meta?.githubCommitSha;
    const created = d.created ?? d.createdAt;
    if (!id || !branch || !sha || created === undefined) continue;
    result.push({
      id,
      branch,
      sha,
      message: firstLine(d.meta?.githubCommitMessage ?? ''),
      status: (d.state ?? d.readyState ?? 'UNKNOWN').toUpperCase(),
      createdAt: created,
      target: d.target ?? null,
    });
  }
  return result;
}

/** dev, uat and main are the three environments; anything else (feature branches) is not tracked. */
export function environmentOf(
  d: Pick<VercelDeployment, 'branch' | 'target'>,
): DeploymentEnvironment | null {
  if (d.target === 'production' || d.branch === 'main') return 'main';
  if (d.branch === 'uat') return 'uat';
  if (d.branch === 'dev') return 'dev';
  return null;
}

export interface VercelConfig {
  token: string;
  teamId: string;
  projectId: string;
}

export class VercelError extends Error {}

/** What the dashboard shows when Vercel says the token may not do this (usually: it was limited to another project). */
export const TOKEN_REFUSED =
  'Vercel refused the access token for the website project. Create a token that can see the project "fatima-hasan" (docs/setup-guide.md, section 1), save it as VERCEL_TOKEN (in .env and in the API project on Vercel) and restart or redeploy the API.';

/** The real Vercel connection (REST API). Every request carries the secret token, which never leaves the server. */
export function createVercelClient(
  config: VercelConfig,
  fetcher: typeof fetch = fetch,
): VercelClient {
  const call = async (path: string, init: RequestInit = {}): Promise<unknown> => {
    const url = new URL(`https://api.vercel.com${path}`);
    url.searchParams.set('teamId', config.teamId);
    const response = await fetcher(url, {
      ...init,
      headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
    }).catch(() => {
      throw new VercelError('Could not reach Vercel');
    });
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = (body as { error?: { message?: string } } | null)?.error?.message;
      if (response.status === 401 || response.status === 403) {
        throw new VercelError(
          message ? `${TOKEN_REFUSED} (Vercel said: ${message})` : TOKEN_REFUSED,
        );
      }
      throw new VercelError(message ?? `Vercel answered ${String(response.status)}`);
    }
    return body;
  };
  return {
    async listDeployments(limit) {
      return parseVercelDeployments(
        await call(`/v6/deployments?projectId=${config.projectId}&limit=${String(limit)}`),
      );
    },
    async productionDeploymentId() {
      const body = (await call(`/v9/projects/${config.projectId}`)) as {
        targets?: { production?: { id?: string; readyState?: string } };
      } | null;
      const production = body?.targets?.production;
      // Vercel names the NEWEST production build here even when it failed. A failed build never serves visitors,
      // so then the newest successful production version is the live one.
      if (
        production?.id &&
        (production.readyState === undefined || production.readyState === 'READY')
      ) {
        return production.id;
      }
      const good = parseVercelDeployments(
        await call(
          `/v6/deployments?projectId=${config.projectId}&target=production&state=READY&limit=1`,
        ),
      );
      return good[0]?.id ?? null;
    },
    async rollback(deploymentId, description) {
      await call(
        `/v1/projects/${config.projectId}/rollback/${encodeURIComponent(deploymentId)}?description=${encodeURIComponent(description.slice(0, 200))}`,
        { method: 'POST' },
      );
    },
  };
}

const webhook = z.object({
  type: z.string(),
  createdAt: z.number().optional(),
  payload: z
    .object({
      target: z.string().nullable().optional(),
      deployment: z
        .object({
          id: z.string(),
          meta: z
            .object({
              githubCommitRef: z.string().optional(),
              githubCommitSha: z.string().optional(),
              githubCommitMessage: z.string().optional(),
            })
            .loose()
            .optional(),
        })
        .loose(),
    })
    .loose(),
});

const STATUS_BY_EVENT: Record<string, string> = {
  'deployment.created': 'BUILDING',
  'deployment.succeeded': 'READY',
  'deployment.ready': 'READY',
  'deployment.error': 'ERROR',
  'deployment.canceled': 'CANCELED',
};

/** Turns a Vercel webhook into what we store, plus a notification for the two events worth knowing about. */
export function parseWebhookEvent(raw: string): {
  record: {
    vercelDeploymentId: string;
    environment: DeploymentEnvironment;
    branch: string;
    status: string;
    commitSha: string;
    commitMessage: string;
    deployedAt: string;
  };
  notice: { title: string; body: string } | null;
} | null {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = webhook.safeParse(json);
  if (!parsed.success) return null;
  const status = STATUS_BY_EVENT[parsed.data.type];
  const meta = parsed.data.payload.deployment.meta;
  if (!status || !meta?.githubCommitRef || !meta.githubCommitSha) return null;
  const environment = environmentOf({
    branch: meta.githubCommitRef,
    target: parsed.data.payload.target ?? null,
  });
  if (!environment) return null;
  const message = firstLine(meta.githubCommitMessage ?? '');
  const sha = meta.githubCommitSha;
  return {
    record: {
      vercelDeploymentId: parsed.data.payload.deployment.id,
      environment,
      branch: meta.githubCommitRef,
      status,
      commitSha: sha,
      commitMessage: message,
      deployedAt: new Date(parsed.data.createdAt ?? Date.now()).toISOString(),
    },
    notice:
      status === 'READY' || status === 'ERROR'
        ? {
            title: `Website version ${status === 'READY' ? 'is live' : 'failed to build'} (${environment})`,
            body: `${sha.slice(0, 7)} ${message}`.trim(),
          }
        : null,
  };
}
