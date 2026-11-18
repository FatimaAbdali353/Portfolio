import { describe, expect, it } from 'vitest';
import { clearSession, loadSession, saveSession } from './auth/session';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('stored sign-in', () => {
  it('is found again while it has not expired', () => {
    const store = memory();
    saveSession({ token: 'abc', expiresAt: 5000 }, store);
    expect(loadSession(1000, store)).toEqual({ token: 'abc', expiresAt: 5000 });
  });
  it('is thrown away once it has expired', () => {
    const store = memory();
    saveSession({ token: 'abc', expiresAt: 5000 }, store);
    expect(loadSession(5000, store)).toBeNull();
    expect(store.getItem('portfolio:admin-session')).toBeNull();
  });
  it('ignores damaged or incomplete data', () => {
    const store = memory();
    store.setItem('portfolio:admin-session', '{nope');
    expect(loadSession(0, store)).toBeNull();
    store.setItem('portfolio:admin-session', JSON.stringify({ token: 1 }));
    expect(loadSession(0, store)).toBeNull();
  });
  it('can be cleared', () => {
    const store = memory();
    saveSession({ token: 'abc', expiresAt: 5000 }, store);
    clearSession(store);
    expect(loadSession(0, store)).toBeNull();
  });
  it('never fails when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadSession(0, blocked)).toBeNull();
    expect(() => {
      saveSession({ token: 'a', expiresAt: 1 }, blocked);
    }).not.toThrow();
    expect(() => {
      clearSession(blocked);
    }).not.toThrow();
  });
});
