/** Fills `{name}` placeholders: format('{n} of {total}', { n: 2, total: 9 }) is "2 of 9". */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
}
