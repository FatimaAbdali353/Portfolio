import { describe, expect, it, vi } from 'vitest';
import { loadPage } from './layout/loadPage';
import { isMissingFile, reloadForNewVersion, watchForNewVersion } from './newVersion';

const memory = (start: Record<string, string> = {}) => {
  const data = { ...start };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
};

describe('recognising a page file that is gone after an update', () => {
  it('knows the messages browsers give, including the one reported from the live site', () => {
    for (const message of [
      "'text/html' is not a valid JavaScript MIME type.", // Chrome / Edge, seen on /contact after the release
      'Failed to fetch dynamically imported module: https://x.example/assets/ContactPage-abc.js', // Chrome
      'error loading dynamically imported module: https://x.example/assets/a.js', // Firefox
      'Importing a module script failed.', // Safari
      'Unable to preload CSS for /assets/a.css',
    ]) {
      expect(isMissingFile(new Error(message)), message).toBe(true);
    }
  });

  it('does not mistake other problems for it', () => {
    for (const other of [
      new Error('Network request failed'),
      new TypeError('x is undefined'),
      null,
      42,
    ]) {
      expect(isMissingFile(other)).toBe(false);
    }
  });
});

describe('reloading once to get the new version', () => {
  it('reloads the first time', () => {
    const reload = vi.fn();
    expect(reloadForNewVersion(memory(), reload, () => 1_000_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('never reloads again within 30 seconds, so a real fault cannot become a reload loop', () => {
    const reload = vi.fn();
    const mem = memory();
    expect(reloadForNewVersion(mem, reload, () => 1_000_000)).toBe(true);
    expect(reloadForNewVersion(mem, reload, () => 1_010_000)).toBe(false);
    expect(reloadForNewVersion(mem, reload, () => 1_029_999)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadForNewVersion(mem, reload, () => 1_030_001)).toBe(true); // a later release is fine again
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does not reload when it cannot remember that it did (blocked storage), because that could repeat forever', () => {
    const reload = vi.fn();
    expect(reloadForNewVersion(null, reload)).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
    };
    expect(reloadForNewVersion(broken, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('Vite announcing a page file it could not load', () => {
  it('reloads for the new version and hides the error when it did so', () => {
    const target = new EventTarget();
    const reloadNow = vi.fn(() => true);
    watchForNewVersion(target, reloadNow);
    const event = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(event);
    expect(reloadNow).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('lets the error through when it did not reload (already tried a moment ago)', () => {
    const target = new EventTarget();
    watchForNewVersion(target, () => false);
    const event = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});

describe('loading a page of the site on demand', () => {
  const Page = () => null;

  it('gives the page when it loads', async () => {
    const loaded = await loadPage(
      () => Promise.resolve({ ContactPage: Page }),
      'ContactPage',
      () => true,
    );
    expect(loaded.default).toBe(Page);
  });

  it('when the page file is gone after an update, reloads once and keeps waiting instead of showing an error', async () => {
    const reload = vi.fn(() => true);
    const outcome = await Promise.race([
      loadPage(
        () => Promise.reject(new Error("'text/html' is not a valid JavaScript MIME type.")),
        'ContactPage',
        reload,
      ).then(
        () => 'finished',
        () => 'failed',
      ),
      new Promise((resolve) => {
        setTimeout(() => {
          resolve('still waiting while the page reloads');
        }, 50);
      }),
    ]);
    expect(outcome).toBe('still waiting while the page reloads');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('shows the error when it had already reloaded a moment ago, and for any other kind of failure', async () => {
    const gone = new Error('Failed to fetch dynamically imported module: https://x/a.js');
    await expect(
      loadPage(
        () => Promise.reject(gone),
        'ContactPage',
        () => false,
      ),
    ).rejects.toBe(gone);
    const reload = vi.fn(() => true);
    const other = new Error('Something else broke');
    await expect(loadPage(() => Promise.reject(other), 'ContactPage', reload)).rejects.toBe(other);
    expect(reload).not.toHaveBeenCalled();
  });
});
