import type { ContentEntry, EntryState } from '@portfolio/types';

/** What the API answered when something went wrong (see docs/api.md). */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
  }

  /** Field problems from a 422, keyed by the top-level field name. */
  get fieldErrors(): Record<string, string[]> {
    const details = this.details as { fieldErrors?: Record<string, string[]> } | undefined;
    return details?.fieldErrors ?? {};
  }
}

/** An entry as the dashboard receives it: the stored entry plus its state and the paths that are missing a translation. */
export interface AdminEntry extends ContentEntry {
  state: EntryState;
  missingTranslations: string[];
}

/** The API address from the build settings. Empty means "same address as this site" (development uses a proxy). */
export function apiBase(): string {
  const value: unknown = import.meta.env.VITE_API_URL;
  return typeof value === 'string' ? value.replace(/\/$/, '') : '';
}

/** Connects the API calls to whoever holds the sign-in (set by AuthProvider). */
export const authBridge: {
  getToken: () => string | null;
  onUnauthorized: () => void;
} = { getToken: () => null, onUnauthorized: () => undefined };

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Calls such as login are made without a token and must not log anyone out when they fail. */
  public?: boolean;
}

export async function adminFetch<T>(
  path: string,
  { method = 'GET', body, public: isPublic = false }: Options = {},
  fetcher: typeof fetch = fetch,
): Promise<T> {
  const token = isPublic ? null : authBridge.getToken();
  const response = await fetcher(`${apiBase()}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && !isPublic) authBridge.onUnauthorized();
    const error = (
      payload as { error?: { code?: string; message?: string; details?: unknown } } | null
    )?.error;
    throw new ApiError(
      error?.message ?? `Request failed (${response.status})`,
      response.status,
      error?.code ?? 'unknown',
      error?.details,
    );
  }
  return payload as T;
}
