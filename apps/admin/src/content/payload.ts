import type { Data, Field } from './config';

type Row = { name?: string; icon?: string };

/**
 * Turns what is on the form into what is sent to the API. Optional fields that were left empty are left out (an empty
 * date is not a date), blank rows are dropped, and fields the form does not show (such as screenshot ids) are kept as they were.
 */
export function buildPayload(fields: readonly Field[], data: Data): Data {
  const out: Data = { ...data };
  const omit = new Set<string>();
  for (const field of fields) {
    const value = out[field.name];
    switch (field.kind) {
      case 'text':
      case 'url':
      case 'date':
      case 'month':
      case 'select':
      case 'reference':
        if (typeof value !== 'string' || value.trim() === '') omit.add(field.name);
        else out[field.name] = value.trim();
        break;
      case 'tags':
        out[field.name] = Array.isArray(value) ? value : [];
        break;
      case 'technologies':
        out[field.name] = (Array.isArray(value) ? (value as Row[]) : [])
          .filter((row) => (row.name ?? '').trim() !== '')
          .map((row) => ({
            name: (row.name ?? '').trim(),
            ...(row.icon ? { icon: row.icon } : {}),
          }));
        break;
      case 'localizedList':
        out[field.name] = (Array.isArray(value) ? (value as { en?: string; ar?: string }[]) : [])
          .map((row) => ({ en: row.en ?? '', ar: row.ar ?? '' }))
          .filter((row) => row.en.trim() !== '' || row.ar.trim() !== '');
        break;
      case 'localized': {
        const v = (value ?? {}) as { en?: string; ar?: string };
        out[field.name] = { en: v.en ?? '', ar: v.ar ?? '' };
        break;
      }
      case 'checkbox':
        out[field.name] = value === true;
        break;
    }
  }
  omit.add('liveDemoUrl'); // retired field: saving a project removes the old value
  return Object.fromEntries(Object.entries(out).filter(([name]) => !omit.has(name)));
}
