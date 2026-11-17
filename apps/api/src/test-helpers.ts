import type { Auth } from './auth';
import { createApp } from './app';
import { loadEnv } from './env';
import { createMemoryStore } from './memory-store';
import { createMemoryStorage } from './storage';
import { createMemoryUploadStore } from './upload-store';

export const ADMIN = 'admin@example.com';
const fakeAuth: Auth = {
  login: (email, password) =>
    Promise.resolve(
      email === ADMIN && password === 'correct'
        ? { accessToken: 'admin-token', refreshToken: 'r', expiresIn: 3600 }
        : null,
    ),
  verify: (token) =>
    Promise.resolve(
      token === 'admin-token' ? ADMIN : token === 'other-token' ? 'other@example.com' : null,
    ),
  sendPasswordReset: () => Promise.resolve(),
};

export function setup() {
  const env = loadEnv({
    APP_ENV: 'uat',
    CORS_ORIGINS: 'http://localhost:5174',
    ADMIN_EMAIL: ADMIN,
  });
  const memory = createMemoryStorage();
  const app = createApp({
    env,
    store: createMemoryStore(),
    auth: fakeAuth,
    uploads: createMemoryUploadStore(),
    storage: memory.adapter,
  });
  const call = (
    method: string,
    path: string,
    body?: unknown,
    token: string | null = 'admin-token',
    headers: Record<string, string> = {},
  ) =>
    app.request(path, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { app, call, files: memory.files };
}

export const t = (en: string, ar: string) => ({ en, ar });
export const validProject = {
  title: t('Site', 'موقع'),
  shortDescription: t('Short', 'قصير'),
  description: t('Long', 'طويل'),
  status: 'completed',
  categories: ['web'],
  technologies: [{ name: 'React' }],
  features: [],
  role: t('Dev', 'مطور'),
  challenges: t('', ''),
  githubUrl: 'https://github.com/x/y',
  liveDemoUrl: 'https://example.com',
  featured: false,
  screenshotIds: [],
};
export const json = async (res: Response) => (await res.json()) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- untyped test JSON
