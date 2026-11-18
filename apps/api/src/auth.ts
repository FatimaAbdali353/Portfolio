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
  /** Sets a new password using the recovery token from the reset email. Returns false if it was refused. */
  updatePassword(accessToken: string, newPassword: string): Promise<boolean>;
  /** Ends the session this token belongs to, so the token stops working at once (not only when it expires). */
  signOut(accessToken: string): Promise<boolean>;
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
    async updatePassword(accessToken, newPassword) {
      // The recovery token itself authorizes the change (Supabase Auth: PUT /auth/v1/user).
      try {
        const response = await fetch(`${url}/auth/v1/user`, {
          method: 'PUT',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ password: newPassword }),
        });
        return response.ok;
      } catch {
        return false;
      }
    },
    async signOut(accessToken) {
      // Supabase Auth: POST /auth/v1/logout?scope=local removes the session of this token (and its refresh tokens).
      try {
        const response = await fetch(`${url}/auth/v1/logout?scope=local`, {
          method: 'POST',
          headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}` },
        });
        return response.ok;
      } catch {
        return false;
      }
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
