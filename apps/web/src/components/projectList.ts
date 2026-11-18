export type SortMode = 'featured' | 'newest' | 'oldest';
export const SORT_MODES: readonly SortMode[] = ['featured', 'newest', 'oldest'];

/** How many projects show at first, and how many more each "Load more" adds. */
export const PAGE_SIZE = 6;

interface Listable {
  sortOrder: number;
  data: { date?: string | undefined; featured: boolean; categories: readonly string[] };
}

/** Every category used by any project, written as first spelled, sorted A to Z. */
export function projectCategories(items: readonly Listable[]): string[] {
  const seen = new Map<string, string>();
  for (const item of items) {
    for (const category of item.data.categories) {
      const key = category.trim().toLowerCase();
      if (key && !seen.has(key)) seen.set(key, category.trim());
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

/** Keeps the projects in one category (matched ignoring capitals). `null` means no filter. */
export function filterByCategory<T extends Listable>(items: readonly T[], category: string | null) {
  if (category === null) return [...items];
  const key = category.trim().toLowerCase();
  return items.filter((item) => item.data.categories.some((c) => c.trim().toLowerCase() === key));
}

/**
 * featured: starred projects first, then the owner's own order.
 * newest / oldest: by date; projects without a date always go last. Ties keep the owner's order.
 */
export function sortProjects<T extends Listable>(items: readonly T[], mode: SortMode): T[] {
  const byOrder = (a: T, b: T) => a.sortOrder - b.sortOrder;
  const copy = [...items];
  if (mode === 'featured') {
    return copy.sort((a, b) => Number(b.data.featured) - Number(a.data.featured) || byOrder(a, b));
  }
  return copy.sort((a, b) => {
    const [x, y] = [a.data.date, b.data.date];
    if (x === y) return byOrder(a, b);
    if (x === undefined) return 1;
    if (y === undefined) return -1;
    return (mode === 'newest' ? y.localeCompare(x) : x.localeCompare(y)) || byOrder(a, b);
  });
}
