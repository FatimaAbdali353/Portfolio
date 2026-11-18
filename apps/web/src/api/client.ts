import type { ContentData, ContentType, PublicMedia } from '@portfolio/types';
import { publicContentResponseSchema, publishSchemas } from '@portfolio/types';
import type { z } from 'zod';

export class ApiError extends Error {}

/** The API address from the build settings. Empty means "same address as the website" (development uses a proxy). */
export function apiBase(): string {
  const value: unknown = import.meta.env.VITE_API_URL;
  return typeof value === 'string' ? value.replace(/\/$/, '') : '';
}

export interface PublicItem<K extends ContentType> {
  id: string;
  sortOrder: number;
  data: ContentData[K];
  media: PublicMedia[];
}

/**
 * Loads the PUBLISHED items of one type. Every item is checked again against the publishing rules, so a damaged
 * record is skipped (and reported in the console) instead of breaking a whole page.
 */
export async function fetchContent<K extends ContentType>(
  type: K,
  fetcher: typeof fetch = fetch,
  base: string = apiBase(),
): Promise<PublicItem<K>[]> {
  const response = await fetcher(`${base}/api/content/${type}`);
  if (!response.ok) throw new ApiError(`Could not load ${type} (${response.status})`);
  const body = publicContentResponseSchema.parse(await response.json());
  const rules = publishSchemas[type] as unknown as z.ZodType<ContentData[K]>;
  const items: PublicItem<K>[] = [];
  for (const item of body.items) {
    const checked = rules.safeParse(item.data);
    if (checked.success)
      items.push({ id: item.id, sortOrder: item.sortOrder, data: checked.data, media: item.media });
    else console.warn(`Skipped a damaged ${type} item (${item.id})`);
  }
  return items;
}
