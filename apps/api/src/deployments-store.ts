import type { DeploymentEnvironment, DeploymentRecord } from '@portfolio/types';
import { DEPLOYMENT_ENVIRONMENTS } from '@portfolio/types';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

interface Result {
  data: unknown;
  error: { message: string } | null;
}

export type DeploymentInput = Omit<DeploymentRecord, 'id'>;

/** Website versions kept for the dashboard. Entries older than 30 days are removed by the daily clean-up. */
export interface DeploymentStore {
  /** Adds new ones and refreshes the status of ones already known (matched by the Vercel id). */
  upsertMany(items: DeploymentInput[]): Promise<void>;
  /** Newest first. */
  list(environment: DeploymentEnvironment | undefined, limit: number): Promise<DeploymentRecord[]>;
  get(id: string): Promise<DeploymentRecord | null>;
}

const row = z.object({
  id: z.string(),
  vercel_deployment_id: z.string(),
  environment: z.enum(DEPLOYMENT_ENVIRONMENTS),
  branch: z.string(),
  status: z.string(),
  commit_sha: z.string(),
  commit_message: z.string(),
  deployed_at: z.string(),
});
const toRecord = (value: unknown): DeploymentRecord => {
  const r = row.parse(value);
  return {
    id: r.id,
    vercelDeploymentId: r.vercel_deployment_id,
    environment: r.environment,
    branch: r.branch,
    status: r.status,
    commitSha: r.commit_sha,
    commitMessage: r.commit_message,
    deployedAt: r.deployed_at,
  };
};

export function createSupabaseDeploymentStore(
  url: string,
  serviceRoleKey: string,
): DeploymentStore {
  const db = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return {
    async upsertMany(items) {
      if (items.length === 0) return;
      const { error } = await db.from('deployments').upsert(
        items.map((d) => ({
          vercel_deployment_id: d.vercelDeploymentId,
          environment: d.environment,
          branch: d.branch,
          status: d.status,
          commit_sha: d.commitSha,
          commit_message: d.commitMessage,
          deployed_at: d.deployedAt,
        })),
        { onConflict: 'vercel_deployment_id' },
      );
      if (error) throw new Error(`Database error: ${error.message}`);
    },
    async list(environment, limit) {
      let query = db.from('deployments').select('*');
      if (environment) query = query.eq('environment', environment);
      const result: Result = await query.order('deployed_at', { ascending: false }).limit(limit);
      if (result.error) throw new Error(`Database error: ${result.error.message}`);
      return z
        .array(z.unknown())
        .parse(result.data ?? [])
        .map(toRecord);
    },
    async get(id) {
      const result: Result = await db.from('deployments').select('*').eq('id', id).maybeSingle();
      if (result.error) throw new Error(`Database error: ${result.error.message}`);
      return result.data ? toRecord(result.data) : null;
    },
  };
}

export function createMemoryDeploymentStore(): DeploymentStore {
  const rows = new Map<string, DeploymentRecord>();
  let counter = 0;
  return {
    upsertMany(items) {
      for (const d of items) {
        const existing = [...rows.values()].find(
          (r) => r.vercelDeploymentId === d.vercelDeploymentId,
        );
        if (existing) rows.set(existing.id, { ...existing, ...d, id: existing.id });
        else {
          counter += 1;
          const id = `20000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
          rows.set(id, { ...d, id });
        }
      }
      return Promise.resolve();
    },
    list: (environment, limit) =>
      Promise.resolve(
        [...rows.values()]
          .filter((r) => !environment || r.environment === environment)
          .sort((a, b) => b.deployedAt.localeCompare(a.deployedAt))
          .slice(0, limit),
      ),
    get: (id) => Promise.resolve(rows.get(id) ?? null),
  };
}
