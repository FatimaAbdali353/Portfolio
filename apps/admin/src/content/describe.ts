import type { ContentEntry } from '@portfolio/types';
import { SETTING_INFO, TYPES } from './config';

type Data = Record<string, unknown>;
const en = (value: unknown): string =>
  typeof value === 'object' && value !== null && 'en' in value && typeof value.en === 'string'
    ? value.en.trim()
    : '';
const str = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** A readable name and a second line for any item, in English. */
export function describeEntry(
  entry: Pick<ContentEntry, 'type' | 'draft' | 'published'>,
  lookup: (id: string) => string = () => '',
): { title: string; subtitle: string } {
  const data = (entry.draft ?? entry.published ?? {}) as Data;
  const blank = '(untitled)';
  switch (entry.type) {
    case 'project':
      return {
        title: en(data['title']) || blank,
        subtitle: [
          str(data['status']).replace('_', ' '),
          Array.isArray(data['categories']) ? data['categories'].join(', ') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      };
    case 'experience':
      return { title: en(data['role']) || blank, subtitle: en(data['organization']) };
    case 'education':
      return { title: en(data['qualification']) || blank, subtitle: en(data['institution']) };
    case 'certificate':
      return { title: en(data['title']) || blank, subtitle: en(data['issuer']) };
    case 'skill_category':
      return { title: en(data['name']) || blank, subtitle: '' };
    case 'skill':
      return { title: str(data['name']) || blank, subtitle: lookup(str(data['categoryId'])) };
    case 'about_card':
      return { title: en(data['title']) || blank, subtitle: str(data['kind']).replace('_', ' ') };
    case 'contact_link':
      return {
        title: en(data['label']) || str(data['kind']) || blank,
        subtitle: str(data['kind']),
      };
    case 'site_setting': {
      const key = str(data['key']);
      const info = (SETTING_INFO as Record<string, { label: string } | undefined>)[key];
      return { title: info?.label ?? (key || blank), subtitle: '' };
    }
  }
}

/** Where an item is edited in the dashboard (settings have their own pages; an item in the Trash is handled on the Trash page). */
export function entryPath(
  entry: Pick<ContentEntry, 'id' | 'type' | 'draft' | 'published'>,
  inTrash = false,
): string {
  if (inTrash) return '/trash';
  if (entry.type === 'site_setting') {
    return `/settings/${String((entry.draft ?? entry.published)?.['key'])}`;
  }
  return `/content/${TYPES[entry.type].slug}/${entry.id}`;
}
