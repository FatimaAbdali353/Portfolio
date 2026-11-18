import { z } from 'zod';
import { contentTypeSchema } from './content';

/** What an AI assistant may be allowed to do. Neither can publish, delete or upload anything. */
export const MCP_SCOPES = ['content:read', 'content:propose'] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

export const mcpChangeSchema = z
  .object({
    action: z.enum(['create', 'update']),
    type: contentTypeSchema,
    /** Required for `update` (the item to change), not allowed for `create`. */
    id: z.uuid().optional(),
    /** The complete data of the item as it should be saved as a DRAFT. */
    data: z.record(z.string(), z.unknown()),
  })
  .strict()
  .superRefine((change, ctx) => {
    if (change.action === 'update' && !change.id)
      ctx.addIssue({ code: 'custom', path: ['id'], message: 'An update needs the id of the item' });
    if (change.action === 'create' && change.id)
      ctx.addIssue({ code: 'custom', path: ['id'], message: 'A new item has no id yet' });
  });
export type McpChange = z.infer<typeof mcpChangeSchema>;

export const MAX_PROPOSAL_CHANGES = 20;
export const proposeChangesSchema = z
  .object({
    summary: z.string().trim().min(3).max(300),
    changes: z.array(mcpChangeSchema).min(1).max(MAX_PROPOSAL_CHANGES),
  })
  .strict();
export type ProposeChanges = z.infer<typeof proposeChangesSchema>;

export type ProposalDecision = 'pending' | 'approved' | 'rejected';

/** A set of changes an AI assistant suggested. Nothing happens until the owner approves it. */
export interface ProposalRecord {
  id: string;
  summary: string;
  changes: McpChange[];
  decision: ProposalDecision;
  /** After approval: what was saved as drafts. */
  result: { applied: { action: string; type: string; id: string }[] } | null;
  error: string | null;
  createdAt: string;
  decidedAt: string | null;
}

/** An AI application the owner has connected. */
export interface ConnectionRecord {
  clientId: string;
  clientName: string;
  connectedAt: string;
  lastUsedAt: string | null;
}
