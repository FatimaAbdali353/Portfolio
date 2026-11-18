import type { DeviceClass } from '@portfolio/types';
import { apiBase } from '../api/client';

export interface TrackingEnvironment {
  /** True while developing: development visits are never counted. */
  dev: boolean;
  /** Counting is off for every build that is not the production one (testing sites share the database, so they must not be counted), and `VITE_ANALYTICS=off` turns it off there too. */
  disabled: boolean;
  doNotTrack: string | null | undefined;
  globalPrivacyControl: boolean | undefined;
  webdriver: boolean | undefined;
}

/** Counting is skipped while developing, when switched off, for automated browsers, and for visitors who asked not to be tracked. */
export function shouldTrack(env: TrackingEnvironment): boolean {
  if (env.dev || env.disabled) return false;
  if (env.doNotTrack === '1' || env.doNotTrack === 'yes') return false;
  if (env.globalPrivacyControl === true) return false;
  if (env.webdriver === true) return false;
  return true;
}

export function currentTrackingEnvironment(): TrackingEnvironment {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return {
    dev: import.meta.env.DEV,
    disabled:
      (import.meta.env.VITE_ANALYTICS as string | undefined) === 'off' ||
      (import.meta.env.VITE_APP_ENV as string | undefined) !== 'production',
    doNotTrack: nav.doNotTrack,
    globalPrivacyControl: nav.globalPrivacyControl,
    webdriver: nav.webdriver,
  };
}

/** Phone, tablet or computer, from the window width only. */
export function deviceClass(width: number): DeviceClass {
  return width < 640 ? 'mobile' : width < 1024 ? 'tablet' : 'desktop';
}

/**
 * Tells the API that a page was shown. Anonymous by design: no cookie, no storage, no visitor id; only the page, the language,
 * the kind of device and (once per visit) the address of the page that linked here. Failures are ignored on purpose.
 */
export function sendPageView(
  view: { path: string; locale: 'en' | 'ar'; width: number; referrer?: string | undefined },
  fetcher: typeof fetch = fetch,
): void {
  void fetcher(`${apiBase()}/api/analytics/pageview`, {
    method: 'POST',
    keepalive: true,
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: view.path,
      locale: view.locale,
      device: deviceClass(view.width),
      ...(view.referrer ? { referrer: view.referrer.slice(0, 500) } : {}),
    }),
  }).catch(() => undefined);
}
