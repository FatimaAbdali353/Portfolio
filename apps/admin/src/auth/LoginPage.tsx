import { Button, Input } from '@portfolio/ui';
import { useState } from 'react';
import type { SyntheticEvent } from 'react';
import { Navigate, useLocation } from 'react-router';
import { ApiError, adminFetch } from '../api/client';
import { useAuth } from './AuthProvider';

const WHY: Record<string, string> = {
  idle: 'You were signed out after a long time without activity.',
  expired: 'Your sign-in ran out. Please sign in again.',
};

/** Sign in with the administrator's email and password. Wrong email and wrong password get the same answer. */
export function LoginPage() {
  const { signedIn, signedOutBecause, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (signedIn) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/'} replace />;
  }

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (forgot) {
        await adminFetch('/api/auth/reset-password', {
          method: 'POST',
          body: { email },
          public: true,
        });
        setResetSent(true);
      } else {
        await login(email, password);
      }
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 429
          ? 'Too many attempts. Please wait a minute and try again.'
          : caught instanceof ApiError && caught.status === 401
            ? 'Incorrect email or password.'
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
        className="fx-card w-full max-w-sm space-y-5 rounded-3xl p-8"
        aria-labelledby="login-title"
      >
        <h1 id="login-title" className="fx-title font-display text-3xl font-bold">
          {forgot ? 'Reset password' : 'Sign in'}
        </h1>
        {!forgot && signedOutBecause && WHY[signedOutBecause] ? (
          <p role="status" className="text-sm text-muted">
            {WHY[signedOutBecause]}
          </p>
        ) : null}
        {resetSent ? (
          <p role="status" className="text-sm">
            If that email belongs to the administrator, a reset link has been sent.
          </p>
        ) : (
          <>
            <div className="space-y-1.5">
              <label htmlFor="email" className="block text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
              />
            </div>
            {!forgot ? (
              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-sm font-medium">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                />
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-red-500 dark:text-red-400">
                {error}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {forgot ? 'Send reset link' : 'Sign in'}
            </Button>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            setForgot(!forgot);
            setError(null);
            setResetSent(false);
          }}
          className="text-sm text-muted underline-offset-4 hover:underline"
        >
          {forgot ? 'Back to sign in' : 'Forgot your password?'}
        </button>
      </form>
    </main>
  );
}
