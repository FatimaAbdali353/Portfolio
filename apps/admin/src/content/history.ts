type Data = Record<string, unknown> | null;

/** Which top-level fields differ between two saved versions (for the history list). */
export function changedFields(previous: Data, current: Data): string[] {
  if (!current) return [];
  if (!previous) return Object.keys(current);
  const keys = new Set([...Object.keys(previous), ...Object.keys(current)]);
  return [...keys].filter((key) => JSON.stringify(previous[key]) !== JSON.stringify(current[key]));
}
