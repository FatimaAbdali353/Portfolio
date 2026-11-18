import type { LucideIcon } from 'lucide-react';
import { Boxes, Globe, Monitor, Smartphone, Terminal } from 'lucide-react';

/** The circular badge icon follows the first category the owner gave the project. */
export function projectIcon(categories: readonly string[]): LucideIcon {
  const first = (categories[0] ?? '').toLowerCase();
  if (/mobile|ios|android|app/.test(first)) return Smartphone;
  if (/desktop/.test(first)) return Monitor;
  if (/erp|business|odoo/.test(first)) return Boxes;
  if (/web|site|portal/.test(first)) return Globe;
  return Terminal;
}

/** A category as the visitor should read it: known ones (Web, Mobile...) are translated, anything else is shown as the owner wrote it. */
export function categoryLabel(name: string, names: Readonly<Record<string, string>>): string {
  return names[name.trim().toLowerCase()] ?? name;
}

/** "Web, Mobile" in the visitor's language (the separator is a comma in English and an Arabic comma in Arabic). */
export function categoriesLabel(
  categories: readonly string[],
  names: Readonly<Record<string, string>>,
  separator: string,
): string {
  return categories.map((c) => categoryLabel(c, names)).join(separator);
}

/** "2026-03" becomes "2026". Projects without a date have no year. */
export function projectYear(date: string | undefined): string | undefined {
  return date && /^\d{4}/.test(date) ? date.slice(0, 4) : undefined;
}
