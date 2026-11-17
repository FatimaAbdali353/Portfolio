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

/** "2026-03" becomes "2026". Projects without a date have no year. */
export function projectYear(date: string | undefined): string | undefined {
  return date && /^\d{4}/.test(date) ? date.slice(0, 4) : undefined;
}
