const KEY = 'portfolio:reloaded-for-new-version';
/** A second reload within this time is never done, so a real fault cannot turn into a reload loop. */
const COOLDOWN_MS = 30_000;

/**
 * After a release, a browser tab that is still running the OLD version asks for page files that the new version no longer has.
 * The server then answers with the home page (HTML), and the browser says things like "Failed to fetch dynamically imported
 * module" or "'text/html' is not a valid JavaScript MIME type". This recognises those messages.
 */
export function isMissingFile(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  return /dynamically imported module|Importing a module script failed|not a valid JavaScript MIME type|Unable to preload CSS|Loading chunk/i.test(
    message,
  );
}

type Memory = Pick<Storage, 'getItem' | 'setItem'>;

/** Reloads the page once to pick up the new version. Returns false (and does nothing) if it already did so a moment ago. */
export function reloadForNewVersion(
  memory: Memory | null = defaultMemory(),
  reload: () => void = () => {
    window.location.reload();
  },
  now: () => number = () => Date.now(),
): boolean {
  // Without a place to remember that we already reloaded, reloading could repeat forever, so then we do not.
  if (!memory) return false;
  try {
    if (now() - Number(memory.getItem(KEY) ?? 0) < COOLDOWN_MS) return false;
    memory.setItem(KEY, String(now()));
  } catch {
    return false;
  }
  reload();
  return true;
}

function defaultMemory(): Memory | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Vite announces a page file that cannot be loaded with this event; the answer is to load the new version instead. */
export function watchForNewVersion(
  target: Pick<EventTarget, 'addEventListener'> = window,
  reloadNow: () => boolean = reloadForNewVersion,
): void {
  target.addEventListener('vite:preloadError', (event) => {
    if (reloadNow()) event.preventDefault();
  });
}
