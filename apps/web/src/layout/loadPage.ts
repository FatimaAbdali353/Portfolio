import type { ComponentType } from 'react';
import { isMissingFile, reloadForNewVersion } from '../newVersion';

/**
 * Loads one page of the site on demand. If the page file is gone because the site was updated while this tab was open,
 * the tab reloads itself once to get the new version (the visitor just sees the loading state a moment longer).
 */
export async function loadPage<K extends string>(
  load: () => Promise<Record<K, ComponentType>>,
  name: K,
  reload: () => boolean = reloadForNewVersion,
): Promise<{ default: ComponentType }> {
  try {
    return { default: (await load())[name] };
  } catch (error) {
    if (isMissingFile(error) && reload()) return new Promise<never>(() => undefined); // the page is reloading
    throw error;
  }
}
