import { usePreferences } from '@portfolio/ui';
import { ar } from './ar';
import { en } from './en';

/** Arabic must provide every key English has; the compiler enforces it. */
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };
export type Dictionary = Widen<typeof en>;

const dictionaries = { en: en as Dictionary, ar } as const;

export function useDictionary(): Dictionary {
  return dictionaries[usePreferences().locale];
}
