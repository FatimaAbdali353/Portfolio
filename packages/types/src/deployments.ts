export const DEPLOYMENT_ENVIRONMENTS = ['dev', 'uat', 'main'] as const;
export type DeploymentEnvironment = (typeof DEPLOYMENT_ENVIRONMENTS)[number];

/** A website version that Vercel built, as kept for the dashboard (30-day retention). */
export interface DeploymentRecord {
  id: string;
  vercelDeploymentId: string;
  environment: DeploymentEnvironment;
  branch: string;
  /** Vercel's state: READY, ERROR, BUILDING, QUEUED, CANCELED... */
  status: string;
  commitSha: string;
  commitMessage: string;
  deployedAt: string;
}

/** The word the administrator must type before production traffic is rolled back. */
export const ROLLBACK_CONFIRMATION = 'ROLLBACK';
