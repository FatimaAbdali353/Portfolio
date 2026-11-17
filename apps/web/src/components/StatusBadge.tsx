import { useDictionary } from '../i18n';

export type ProjectStatus = 'completed' | 'in_progress' | 'planned';

/** The project status as a colored pill. The word is always shown, so color is never the only signal. */
export function StatusBadge({ status }: { status: ProjectStatus }) {
  const t = useDictionary();
  return (
    <span className="status-pill" data-status={status}>
      {t.projects.status[status]}
    </span>
  );
}
