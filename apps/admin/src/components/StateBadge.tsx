import type { EntryState } from '@portfolio/types';

/** Draft / Published / Modified as a colored pill (the words are always written). Reuses the website's status colors. */
const LOOK: Record<EntryState, { label: string; status: string }> = {
  draft: { label: 'Draft', status: 'planned' },
  published: { label: 'Published', status: 'completed' },
  modified: { label: 'Unpublished changes', status: 'in_progress' },
};

export function StateBadge({ state }: { state: EntryState }) {
  return (
    <span className="status-pill" data-status={LOOK[state].status}>
      {LOOK[state].label}
    </span>
  );
}
