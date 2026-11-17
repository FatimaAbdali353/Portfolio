import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Arabic is right-to-left. Physical direction classes (ml-4, text-left, left-0 ...) would not flip,
 * so only logical ones (ms-4, text-start, start-0 ...) are allowed in UI source.
 */
const FORBIDDEN =
  /(?<![\w-])(?:-?(?:ml|mr|pl|pr)-(?:\d|\[|px|auto)|-?(?:left|right)-(?:\d|\[|px|full|1\/2)|text-(?:left|right)|rounded-(?:l|r|tl|tr|bl|br)(?:-|\s|")|border-(?:l|r)(?:-|\s|"))/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name === 'node_modules' || name === 'dist' ? [] : files(path);
    return /\.(tsx?|jsx?)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe('RTL guard', () => {
  const roots = ['apps/web/src', 'apps/admin/src', 'packages/ui/src'];
  it('finds source files to check', () => {
    expect(roots.flatMap(files).length).toBeGreaterThan(5);
  });
  it('uses no physical left/right classes', () => {
    const offenders = roots.flatMap(files).flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .map((line, i) => ({ file, line: i + 1, text: line }))
        .filter(({ text }) => FORBIDDEN.test(text))
        .map(({ file, line, text }) => `${file}:${line}  ${text.trim()}`),
    );
    expect(offenders).toEqual([]);
  });
  it('the guard itself catches physical classes and allows logical ones', () => {
    for (const bad of [
      'ml-4',
      'pr-2',
      'text-left',
      'left-0',
      'rounded-l-lg',
      'border-r',
      '-mr-2',
    ]) {
      expect(FORBIDDEN.test(`className="${bad}"`), bad).toBe(true);
    }
    for (const good of [
      'ms-4',
      'pe-2',
      'text-start',
      'start-0',
      'rounded-s-lg',
      'border-e',
      'mx-4',
      'rounded-full',
      'border-border',
    ]) {
      expect(FORBIDDEN.test(`className="${good}"`), good).toBe(false);
    }
  });
});
