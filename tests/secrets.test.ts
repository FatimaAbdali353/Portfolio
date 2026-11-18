import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

/** Shapes of real secrets. Strong patterns only, so ordinary test values never trigger them. */
const SECRET_SHAPES: [string, RegExp][] = [
  [
    'a login token (JWT, such as a Supabase key)',
    /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/,
  ],
  ['a GitHub token', /\b(ghp|gho|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/],
  ['an Aiven database password', /AVNS_[A-Za-z0-9_-]{8,}/],
  ['an API secret key (sk-...)', /\bsk-[A-Za-z0-9]{24,}/],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  [
    'a database address that contains a password',
    /\b(postgres(ql)?|mysql|mongodb(\+srv)?):\/\/[^:/@\s]+:[^@\s]{4,}@/,
  ],
  ['a Vercel or Stripe style token', /\b(vcp|sk_live|rk_live)_[A-Za-z0-9]{16,}/],
];

const BINARY = /\.(png|jpe?g|webp|gif|ico|pdf|woff2?|ttf|otf|zip|gz|lock)$/i;
const tracked = (): string[] =>
  execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter(
      (file) =>
        file && existsSync(join(root, file)) && !BINARY.test(file) && file !== 'pnpm-lock.yaml',
    );

describe('secrets', () => {
  it('are not in any file that is tracked by git', () => {
    const found: string[] = [];
    for (const file of tracked()) {
      if (file === 'tests/secrets.test.ts') continue;
      const path = join(root, file);
      if (statSync(path).size > 3_000_000) continue;
      const text = readFileSync(path, 'utf8');
      for (const [name, shape] of SECRET_SHAPES)
        if (shape.test(text)) found.push(`${file}: looks like ${name}`);
    }
    expect(found).toEqual([]);
  });

  it('never put a private settings file under git control (only .env.example may be tracked)', () => {
    const envFiles = tracked().filter((file) => /(^|\/)\.env(\.|$)/.test(file));
    expect(envFiles).toEqual(['.env.example']);
    expect(readFileSync(join(root, '.gitignore'), 'utf8')).toMatch(/^\.env$/m);
  });

  it('are never filled in .env.example, and secrets never get a browser-visible VITE_ name', () => {
    const lines = readFileSync(join(root, '.env.example'), 'utf8')
      .split('\n')
      .map((line) => /^([A-Z0-9_]+)=(.*)$/.exec(line))
      .filter((m): m is RegExpExecArray => m !== null);
    expect(lines.length).toBeGreaterThan(10);
    const secretNames = /SECRET|SERVICE_ROLE|TOKEN|PASSWORD|PRIVATE/;
    for (const [, name = '', rawValue = ''] of lines) {
      const value = rawValue.replace(/\s+#.*$/, '').trim();
      if (secretNames.test(name)) expect(value, `${name} must stay empty`).toBe('');
      if (name.startsWith('VITE_'))
        expect(name, 'a VITE_ setting is visible to every visitor').not.toMatch(secretNames);
    }
  });
});

/** Looks through the built website and dashboard (when they have been built) for anything that must stay on the server. */
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : /\.(js|css|html|map|txt|json)$/.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );

describe('built sites', () => {
  for (const app of ['web', 'admin']) {
    const dist = join(root, 'apps', app, 'dist');
    it.skipIf(!existsSync(dist))(`the ${app} build contains no server secrets`, () => {
      // Names of server-only settings, and the shapes of real secrets. (The dashboard's help text may name VERCEL_TOKEN so you know what to
      // set; that is a name, not a secret, so it is not in this list.)
      const forbidden = [
        /SUPABASE_SERVICE_ROLE_KEY/,
        /service_role/,
        /CRON_SECRET/,
        /VERCEL_WEBHOOK_SECRET/,
        /ADMIN_EMAIL/,
        ...SECRET_SHAPES.map(([, shape]) => shape),
      ];
      const hits: string[] = [];
      for (const file of files(dist)) {
        const text = readFileSync(file, 'utf8');
        for (const shape of forbidden)
          if (shape.test(text))
            hits.push(`${file.replace(root, '')}: ${shape.source.slice(0, 40)}`);
      }
      expect(hits).toEqual([]);
    });
  }
});
