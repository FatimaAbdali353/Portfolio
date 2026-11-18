import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ContentEntry, ContentType, McpScope } from '@portfolio/types';
import {
  CONTENT_TYPES,
  MAX_PROPOSAL_CHANGES,
  contentTypeSchema,
  draftShape,
  entryState,
  proposeChangesSchema,
  publishSchemas,
} from '@portfolio/types';
import { findMissingTranslations } from '@portfolio/utils';
import { z } from 'zod';
import type { McpDeps } from './deps';

const MAX_PENDING = 20;
const MAX_PROPOSAL_BYTES = 100_000;

const text = (value: unknown): string =>
  typeof value === 'object' && value !== null && 'en' in value && typeof value.en === 'string'
    ? value.en
    : '';

/** A short readable name for any item. */
export function labelOf(entry: Pick<ContentEntry, 'type' | 'draft' | 'published'>): string {
  const data = entry.draft ?? entry.published ?? {};
  for (const key of ['title', 'name', 'qualification', 'role', 'label']) {
    const value = data[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (text(value).trim()) return text(value).trim();
  }
  if (typeof data['key'] === 'string') return data['key'];
  return typeof data['kind'] === 'string' ? data['kind'] : entry.type;
}

const ok = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
});
const fail = (message: string) => ({
  isError: true,
  content: [{ type: 'text' as const, text: message }],
});

/** Problems with one suggested change, or an empty list when it can be proposed. */
async function problemsWith(
  change: {
    action: 'create' | 'update';
    type: ContentType;
    id?: string | undefined;
    data: Record<string, unknown>;
  },
  deps: Pick<McpDeps, 'content'>,
): Promise<string[]> {
  const shape = draftShape(change.type).safeParse(change.data);
  const problems: string[] = shape.success
    ? []
    : shape.error.issues.map((issue) => `${issue.path.join('.') || 'data'}: ${issue.message}`);
  if (change.action === 'update' && change.id) {
    const existing = await deps.content.get(change.id);
    if (!existing || existing.deletedAt) problems.push(`There is no item with id ${change.id}`);
    else if (existing.type !== change.type)
      problems.push(`Item ${change.id} is a ${existing.type}, not a ${change.type}`);
  }
  return problems;
}
export { problemsWith };

/**
 * Builds the assistant's tools for one request. Reading needs `content:read`; suggesting needs `content:propose`.
 * There is deliberately NO tool that publishes, deletes, restores, uploads or changes settings directly: suggested
 * changes wait for the owner's approval in the dashboard and then become DRAFTS.
 */
export function createMcpServer(deps: McpDeps, scopes: readonly McpScope[]): McpServer {
  const server = new McpServer(
    { name: 'portfolio', version: '1.0.0' },
    {
      instructions:
        "This is the owner's portfolio website. You can read its content and suggest changes. Suggestions are not applied until the owner approves them in their dashboard, and then they only become drafts that the owner publishes. Every text has an English and an Arabic version ({en, ar}); an empty string means not translated yet. Use get_content_rules before writing data.",
    },
  );
  const canRead = scopes.includes('content:read');
  const canPropose = scopes.includes('content:propose');

  if (canRead) {
    server.registerTool(
      'get_site_overview',
      {
        title: 'Site overview',
        description:
          'How many items of each kind exist, how many are not published yet, and how many have missing translations.',
        annotations: { readOnlyHint: true },
      },
      async () => {
        const all = await deps.content.list();
        return ok(
          CONTENT_TYPES.map((type) => {
            const items = all.filter((e) => e.type === type);
            return {
              type,
              total: items.length,
              notPublished: items.filter((e) => entryState(e) !== 'published').length,
              withMissingTranslations: items.filter(
                (e) => findMissingTranslations(e.draft ?? e.published).length > 0,
              ).length,
            };
          }),
        );
      },
    );

    server.registerTool(
      'list_content',
      {
        title: 'List content',
        description:
          'The items of one kind: id, a readable name, whether it is published, and which texts miss a translation.',
        inputSchema: { type: contentTypeSchema },
        annotations: { readOnlyHint: true },
      },
      async ({ type }) => {
        const items = await deps.content.list(type);
        return ok(
          items.map((e) => ({
            id: e.id,
            name: labelOf(e),
            state: entryState(e),
            missingTranslations: findMissingTranslations(e.draft ?? e.published),
            sortOrder: e.sortOrder,
          })),
        );
      },
    );

    server.registerTool(
      'get_content',
      {
        title: 'Get one item',
        description:
          'The full data of one item: the draft (if there is one) and the published version.',
        inputSchema: { id: z.uuid() },
        annotations: { readOnlyHint: true },
      },
      async ({ id }) => {
        const entry = await deps.content.get(id);
        if (!entry || entry.deletedAt) return fail(`There is no item with id ${id}`);
        return ok({
          id: entry.id,
          type: entry.type,
          state: entryState(entry),
          draft: entry.draft,
          published: entry.published,
        });
      },
    );

    server.registerTool(
      'get_content_rules',
      {
        title: 'Rules for one kind of item',
        description:
          'The exact fields an item of this kind has and the rules it must follow to be published (JSON Schema). Read this before proposing data.',
        inputSchema: { type: contentTypeSchema },
        annotations: { readOnlyHint: true },
      },
      ({ type }) => ok(z.toJSONSchema(publishSchemas[type], { unrepresentable: 'any' })),
    );

    server.registerTool(
      'list_proposals',
      {
        title: 'Your earlier suggestions',
        description: 'Suggestions made so far and whether the owner approved or rejected them.',
        inputSchema: { decision: z.enum(['pending', 'approved', 'rejected']).optional() },
        annotations: { readOnlyHint: true },
      },
      async ({ decision }) =>
        ok(
          (await deps.proposals.list(20, decision)).map((p) => ({
            id: p.id,
            summary: p.summary,
            decision: p.decision,
            changes: p.changes.length,
            error: p.error,
            createdAt: p.createdAt,
          })),
        ),
    );
  }

  if (canPropose) {
    server.registerTool(
      'propose_changes',
      {
        title: 'Suggest changes',
        description: `Suggest up to ${String(MAX_PROPOSAL_CHANGES)} changes (create or update items). NOTHING changes now: the owner reviews the suggestion in their dashboard and, if they approve, the items are saved as DRAFTS that the owner still has to publish. For an update, send the complete new data of the item (get it with get_content first). Cannot publish, delete or upload files.`,
        inputSchema: proposeChangesSchema.shape,
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
      },
      async (input) => {
        const parsed = proposeChangesSchema.safeParse(input);
        if (!parsed.success)
          return fail(`Invalid suggestion: ${JSON.stringify(z.flattenError(parsed.error))}`);
        if (JSON.stringify(parsed.data).length > MAX_PROPOSAL_BYTES)
          return fail('The suggestion is too large. Send fewer changes at a time.');
        if ((await deps.proposals.countPending()) >= MAX_PENDING)
          return fail(
            `There are already ${String(MAX_PENDING)} suggestions waiting for the owner. Wait until some are decided.`,
          );
        const problems: string[] = [];
        for (const [index, change] of parsed.data.changes.entries()) {
          for (const problem of await problemsWith(change, deps))
            problems.push(`Change ${String(index + 1)}: ${problem}`);
        }
        if (problems.length > 0)
          return fail(`Nothing was saved. Fix these first:\n${problems.join('\n')}`);
        const proposal = await deps.proposals.create(parsed.data);
        await deps.notify('The AI assistant suggested changes', parsed.data.summary);
        return ok({
          proposalId: proposal.id,
          status: 'pending',
          note: 'Nothing has changed yet. The owner must approve this in their dashboard, and approved items become drafts they publish themselves.',
        });
      },
    );
  }
  return server;
}
