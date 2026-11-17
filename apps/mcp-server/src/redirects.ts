/** https addresses, or http only on the owner's own computer (localhost). Never a fragment, never anything else. */
export function isAllowedRedirectUri(value: string): boolean {
  if (value.length > 2000) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.hash !== '' || value.includes('#')) return false;
  if (url.username !== '' || url.password !== '') return false;
  if (url.protocol === 'https:') return true;
  return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}

/** Where the owner is being sent, shown on the approval screen so a look-alike address is easy to spot. */
export const redirectHost = (value: string): string => {
  try {
    return new URL(value).host;
  } catch {
    return value;
  }
};
