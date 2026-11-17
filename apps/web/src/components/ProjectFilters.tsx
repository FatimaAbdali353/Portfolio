import { cn } from '@portfolio/ui';
import { useId } from 'react';
import { useDictionary } from '../i18n';
import type { SortMode } from './projectList';
import { SORT_MODES } from './projectList';
import { categoryLabel } from './projectMeta';

/** Category chips (one can be chosen, or All) and the sort menu. State lives in the page. */
export function ProjectFilters({
  categories,
  category,
  onCategory,
  sort,
  onSort,
}: {
  categories: readonly string[];
  category: string | null;
  onCategory: (category: string | null) => void;
  sort: SortMode;
  onSort: (sort: SortMode) => void;
}) {
  const t = useDictionary();
  const sortId = useId();
  const chip = (label: string, active: boolean, onClick: () => void) => (
    <li key={label}>
      <button
        type="button"
        aria-pressed={active}
        onClick={onClick}
        className={cn(
          'rounded-full border-2 px-3.5 py-1 text-[0.8125rem] font-medium',
          active ? 'fx-neon' : 'fx-lit fx-lit-border text-foreground',
        )}
      >
        {label}
      </button>
    </li>
  );
  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
      {categories.length > 0 ? (
        <ul aria-label={t.projects.filterBy} className="flex flex-wrap gap-2">
          {chip(t.projects.all, category === null, () => {
            onCategory(null);
          })}
          {categories.map((name) =>
            chip(categoryLabel(name, t.projects.categoryNames), category === name, () => {
              onCategory(name);
            }),
          )}
        </ul>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={sortId} className="text-muted">
          {t.projects.sortBy}
        </label>
        <select
          id={sortId}
          value={sort}
          onChange={(event) => {
            onSort(event.target.value as SortMode);
          }}
          className="fx-field h-10 rounded-xl border border-border-strong bg-surface px-3 text-foreground"
        >
          {SORT_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {t.projects.sort[mode]}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
