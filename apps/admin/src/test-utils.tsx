import type { ContentType } from '@portfolio/types';
import { entryState, publishSchemas } from '@portfolio/types';
import { PreferencesProvider } from '@portfolio/ui';
import { findMissingTranslations } from '@portfolio/utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { z } from 'zod';
import type { AdminEntry } from './api/client';
import { AuthProvider } from './auth/AuthProvider';
import { saveSession } from './auth/session';
import { routes } from './routes';

type Stored = Omit<AdminEntry, 'state' | 'missingTranslations'>;

/** A small in-memory copy of the API (see docs/api.md), so whole flows can be tested without a server. */
export function fakeApi() {
  const store = new Map<string, Stored>();
  const calls: { method: string; path: string; body: unknown; auth: string | null }[] = [];
  const clock = { n: 0 };
  const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, clock.n++)).toISOString();
  const present = (e: Stored): AdminEntry => ({
    ...e,
    state: entryState(e),
    missingTranslations: findMissingTranslations(e.draft ?? e.published),
  });
  const json = (body: unknown, status = 200) =>
    Promise.resolve(
      new Response(status === 204 ? null : JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  const error = (status: number, code: string, message: string, details?: unknown) =>
    json({ error: { code, message, ...(details === undefined ? {} : { details }) } }, status);

  const add = (
    type: ContentType,
    data: Record<string, unknown>,
    { published = false, trashed = false }: { published?: boolean; trashed?: boolean } = {},
  ): Stored => {
    const entry: Stored = {
      id: crypto.randomUUID(),
      type,
      draft: published ? null : data,
      published: published ? data : null,
      sortOrder: 0,
      publishedAt: published ? stamp() : null,
      deletedAt: trashed ? stamp() : null,
      createdAt: stamp(),
      updatedAt: stamp(),
    };
    store.set(entry.id, entry);
    return entry;
  };

  const fetcher = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      'http://x',
    );
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body =
      typeof init?.body === 'string'
        ? (JSON.parse(init.body) as Record<string, unknown>)
        : undefined;
    const path = url.pathname;
    calls.push({ method, path, body, auth: headers.get('Authorization') });

    if (path === '/api/auth/login') {
      return body?.['password'] === 'right-password'
        ? json({ accessToken: 'tok', refreshToken: 'r', expiresIn: 3600 })
        : error(401, 'invalid_credentials', 'Incorrect email or password');
    }
    if (path === '/api/auth/reset-password') return json({ message: 'sent' }, 202);
    if (headers.get('Authorization') !== 'Bearer tok')
      return error(401, 'unauthorized', 'Sign in required');

    const live = [...store.values()].filter((e) => e.deletedAt === null);
    if (path === '/api/drafts' && method === 'GET') {
      const type = url.searchParams.get('type');
      return json({ items: live.filter((e) => !type || e.type === type).map(present) });
    }
    if (path === '/api/drafts' && method === 'POST') {
      return json(
        present(add(body?.['type'] as ContentType, body?.['data'] as Record<string, unknown>)),
        201,
      );
    }
    const id = path.split('/')[3] ?? '';
    const entry = store.get(id);
    if (path.startsWith('/api/drafts/') && method === 'PUT' && entry) {
      entry.draft = body?.['data'] as Record<string, unknown>;
      entry.updatedAt = stamp();
      return json(present(entry));
    }
    if (path.startsWith('/api/drafts/') && method === 'DELETE' && entry) {
      entry.deletedAt = stamp();
      return json(present(entry));
    }
    if (path.startsWith('/api/publish/') && entry) {
      if (!entry.draft)
        return error(409, 'nothing_to_publish', 'This item has no draft to publish');
      const check = publishSchemas[entry.type].safeParse(entry.draft);
      if (!check.success) {
        return error(
          422,
          'validation_failed',
          'Fix these problems before publishing',
          z.flattenError(check.error as z.ZodError),
        );
      }
      entry.published = entry.draft;
      entry.draft = null;
      entry.publishedAt = stamp();
      return json(present(entry));
    }
    if (path === '/api/trash' && method === 'GET') {
      return json({ items: [...store.values()].filter((e) => e.deletedAt !== null).map(present) });
    }
    if (path.endsWith('/restore') && entry) {
      entry.deletedAt = null;
      return json(present(entry));
    }
    if (path.startsWith('/api/trash/') && method === 'DELETE' && entry) {
      store.delete(id);
      return json(null, 204);
    }
    if (path === '/api/history') return json({ items: [] });
    return error(404, 'not_found', 'Route not found');
  });
  return { fetch: fetcher, store, calls, add };
}

export function signIn() {
  saveSession({ token: 'tok', expiresAt: Date.now() + 3600_000 });
}

/** Renders the whole admin at an address, with every provider, like main.tsx does. */
export function renderAdmin(path: string, { idleLimitMs }: { idleLimitMs?: number } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <PreferencesProvider lockLocale="en">
      <QueryClientProvider client={client}>
        <AuthProvider {...(idleLimitMs === undefined ? {} : { idleLimitMs })}>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </PreferencesProvider>,
  );
  return { ...view, router };
}

export function stubMatchMedia() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
