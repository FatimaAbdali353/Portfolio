import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { adminFetch, authBridge } from '../api/client';
import type { SignOutReason, StoredSession } from './session';
import { IDLE_LIMIT_MS, clearSession, loadSession, saveSession } from './session';

interface AuthValue {
  signedIn: boolean;
  /** Why the last sign-out happened, so the login page can explain it. */
  signedOutBecause: SignOutReason | null;
  login: (email: string, password: string) => Promise<void>;
  logout: (reason?: SignOutReason) => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const;

/** Holds the sign-in. Signs out after 30 quiet minutes and when the token expires. */
export function AuthProvider({
  children,
  idleLimitMs = IDLE_LIMIT_MS,
}: {
  children: ReactNode;
  idleLimitMs?: number;
}) {
  const [session, setSession] = useState<StoredSession | null>(() => loadSession());
  const [reason, setReason] = useState<SignOutReason | null>(null);
  const token = useRef<string | null>(session?.token ?? null);
  token.current = session?.token ?? null;

  const logout = useCallback((why: SignOutReason = 'manual') => {
    // Also end the session on the server (best effort), so a copied token stops working at once instead of at its expiry.
    // Not when the server itself just refused the token ('expired'): there is nothing left to end.
    if (why !== 'expired' && token.current) {
      void adminFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    }
    clearSession();
    token.current = null;
    setSession(null);
    setReason(why);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await adminFetch<{ accessToken: string; expiresIn: number }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      public: true,
    });
    const next = { token: result.accessToken, expiresAt: Date.now() + result.expiresIn * 1000 };
    saveSession(next);
    token.current = next.token;
    setReason(null);
    setSession(next);
  }, []);

  // API calls read the token from here; a 401 anywhere signs out. This is set while rendering (not in an effect) on
  // purpose: effects of the pages below would otherwise run first and send their first requests without the token.
  authBridge.getToken = () => token.current;
  authBridge.onUnauthorized = () => {
    logout('expired');
  };
  useEffect(
    () => () => {
      authBridge.getToken = () => null;
      authBridge.onUnauthorized = () => undefined;
    },
    [],
  );

  // Sign out when the token runs out and after a long quiet period.
  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (expiresAt === undefined) return;
    const timer = setTimeout(
      () => {
        logout('expired');
      },
      Math.max(0, expiresAt - Date.now()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [expiresAt, logout]);

  const signedIn = session !== null;
  useEffect(() => {
    if (!signedIn) return;
    let timer = setTimeout(() => {
      logout('idle');
    }, idleLimitMs);
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        logout('idle');
      }, idleLimitMs);
    };
    for (const name of ACTIVITY_EVENTS) window.addEventListener(name, reset, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, reset);
    };
  }, [signedIn, idleLimitMs, logout]);

  const value = useMemo<AuthValue>(
    () => ({ signedIn, signedOutBecause: reason, login, logout }),
    [signedIn, reason, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
