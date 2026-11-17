import { Button, Input } from '@portfolio/ui';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, adminFetch } from '../api/client';

export const MIN_PASSWORD_LENGTH = 12;

/** Reads the recovery token from the link in the reset email (it travels in the part of the address after "#"). */
export function readRecoveryToken(hash: string): { token: string | null; failed: boolean } {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('type') === 'recovery' ? params.get('access_token') : null;
  return { token, failed: params.has('error') || params.has('error_description') };
}

/** The page the reset email links to: choose a new password. The token is kept in memory only and removed from the address bar. */
export function ResetPasswordPage() {
  const [recovery] = useState(() => {
    const result = readRecoveryToken(window.location.hash);
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    return result;
  });
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Use at least ${String(MIN_PASSWORD_LENGTH)} characters.`);
      return;
    }
    if (password !== again) {
      setError('The two passwords are not the same.');
      return;
    }
    setBusy(true);
    try {
      await adminFetch('/api/auth/update-password', {
        method: 'POST',
        body: { accessToken: recovery.token, password },
        public: true,
      });
      setDone(true);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 401
          ? 'This reset link is invalid or has expired. Ask for a new one on the sign-in page.'
          : caught instanceof ApiError && caught.status === 429
            ? 'Too many attempts. Please wait a minute and try again.'
            : caught instanceof ApiError
              ? caught.message
              : 'Could not reach the server. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="grid min-h-dvh place-items-center p-4">
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        noValidate
        className="fx-card w-full max-w-sm space-y-5 rounded-3xl p-8"
        aria-labelledby="reset-title"
      >
        <h1 id="reset-title" className="fx-title font-display text-3xl font-bold">
          New password
        </h1>
        {done ? (
          <>
            <p role="status">Your password was changed. You can sign in now.</p>
            <Button asChild className="w-full">
              <Link to="/login">Go to sign in</Link>
            </Button>
          </>
        ) : recovery.token === null ? (
          <>
            <p role="alert">
              {recovery.failed
                ? 'This reset link is invalid or has expired.'
                : 'Open this page from the link in the password reset email.'}
            </p>
            <Link to="/login" className="text-sm underline underline-offset-4">
              Back to sign in
            </Link>
          </>
        ) : (
          <>
            <div className="space-y-1.5">
              <label htmlFor="new-password" className="block text-sm font-medium">
                New password
              </label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                aria-describedby="password-help"
              />
              <p id="password-help" className="text-sm text-muted">
                At least {MIN_PASSWORD_LENGTH} characters. A few random words work well.
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="again" className="block text-sm font-medium">
                Type it again
              </label>
              <Input
                id="again"
                type="password"
                autoComplete="new-password"
                value={again}
                onChange={(e) => {
                  setAgain(e.target.value);
                }}
              />
            </div>
            {error ? (
              <p role="alert" className="text-sm text-red-500 dark:text-red-400">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              Save new password
            </Button>
          </>
        )}
      </form>
    </main>
  );
}
