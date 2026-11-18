/**
 * The sign-in lives in the browser tab only (sessionStorage): it disappears when the tab is closed, after the
 * idle time below, and when the token itself expires. The refresh token is never kept.
 */
export const IDLE_LIMIT_MS = 30 * 60 * 1000;
const KEY = 'portfolio:admin-session';

export interface StoredSession {
  token: string;
  /** When the token stops working (milliseconds since 1970). */
  expiresAt: number;
}

export function loadSession(
  now: number = Date.now(),
  storage: Pick<Storage, 'getItem' | 'removeItem'> = sessionStorage,
): StoredSession | null {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (typeof parsed.token !== 'string' || typeof parsed.expiresAt !== 'number') return null;
    if (parsed.expiresAt <= now) {
      storage.removeItem(KEY);
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function saveSession(
  session: StoredSession,
  storage: Pick<Storage, 'setItem'> = sessionStorage,
): void {
  try {
    storage.setItem(KEY, JSON.stringify(session));
  } catch {
    // Storage can be blocked; the sign-in then simply lasts until the page is reloaded.
  }
}

export function clearSession(storage: Pick<Storage, 'removeItem'> = sessionStorage): void {
  try {
    storage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
}

export type SignOutReason = 'idle' | 'expired' | 'manual';
