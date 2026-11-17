import { createClient } from '@supabase/supabase-js';

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Authentication boundary. Production uses Supabase Auth; tests use a fake. */
export interface Auth {
  login(email: string, password: string): Promise<Session | null>;
  /** Returns the verified user's email, or null if the token is invalid or expired. */
  verify(accessToken: string): Promise<string | null>;
  sendPasswordReset(email: string): Promise<void>;
}

export function createSupabaseAuth(url: string, anonKey: string, resetRedirectUrl?: string): Auth {
  const client = () =>
    createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    async login(email, password) {
      const { data, error } = await client().auth.signInWithPassword({ email, password });
      if (error) return null;
      return {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in,
      };
    },
    async verify(accessToken) {
      const { data, error } = await client().auth.getUser(accessToken);
      return error || !data.user.email ? null : data.user.email.toLowerCase();
    },
    async sendPasswordReset(email) {
      // Result is deliberately ignored so callers cannot learn whether an account exists.
      await client().auth.resetPasswordForEmail(
        email,
        resetRedirectUrl ? { redirectTo: resetRedirectUrl } : {},
      );
    },
  };
}
