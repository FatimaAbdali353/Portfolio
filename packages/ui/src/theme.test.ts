import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');

type Tokens = Record<string, string>;

/** Reads the custom properties declared for one theme + palette combination. */
function tokensFor(theme: string, palette: string): Tokens {
  const selector = `[data-theme='${theme}'][data-palette='${palette}'] {`;
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Missing block for ${theme}/${palette}`);
  const body = css.slice(start + selector.length, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6}|\d{1,3} \d{1,3} \d{1,3});/gi)].map((m) => [
      m[1] as string,
      m[2] as string,
    ]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const COMBOS = [
  ['dark', 'purple-pink'],
  ['light', 'purple-pink'],
  ['dark', 'amber-orange'],
  ['light', 'amber-orange'],
] as const;

// [foreground token, background token, minimum ratio] per WCAG 2.2 AA
const RULES: [string, string, number][] = [
  ['foreground', 'background', 4.5],
  ['foreground', 'surface', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'surface', 4.5],
  ['primary-foreground', 'primary', 4.5], // button text
  ['primary-foreground', 'secondary', 4.5], // button text at the far end of the button gradient
  ['primary', 'background', 4.5], // links / accent text
  ['primary', 'surface', 4.5],
  ['secondary', 'background', 4.5],
  ['secondary', 'surface', 4.5],
  ['ring', 'background', 3], // keyboard focus indicator (non-text)
  ['ring', 'surface', 3],
  ['border-strong', 'background', 3], // form control outlines (non-text)
  ['border-strong', 'surface', 3],
];

describe.each(COMBOS)('%s / %s contrast', (theme, palette) => {
  const tokens = tokensFor(theme, palette);
  it.each(RULES)('%s on %s is at least %d:1', (fg, bg, min) => {
    const [a, b] = [tokens[fg], tokens[bg]];
    expect(a, `token ${fg}`).toBeDefined();
    expect(b, `token ${bg}`).toBeDefined();
    expect(contrast(a as string, b as string)).toBeGreaterThanOrEqual(min);
  });
});

describe('theme tokens', () => {
  it('defines the same tokens in all four combinations', () => {
    const names = COMBOS.map(([t, p]) => Object.keys(tokensFor(t, p)).sort().join());
    expect(new Set(names).size).toBe(1);
  });

  it('keeps the spec palette accents', () => {
    expect(tokensFor('dark', 'purple-pink')).toMatchObject({
      primary: '#a78bfa',
      secondary: '#ec78b9',
      ring: '#d8b4fe',
      background: '#171321',
    });
    expect(tokensFor('dark', 'amber-orange')).toMatchObject({
      primary: '#e6a756',
      ring: '#f4c58b',
      background: '#171a20',
    });
  });
});

const hexToRgb = (hex: string): string =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');

describe.each(COMBOS)('%s / %s glow', (theme, palette) => {
  const tokens = tokensFor(theme, palette);
  it('glow colors match the accent colors', () => {
    expect(tokens['glow']).toBe(hexToRgb(tokens['primary'] as string));
    expect(tokens['glow-2']).toBe(hexToRgb(tokens['secondary'] as string));
  });
});

describe('interaction effects', () => {
  /** Removes `@media (prefers-reduced-motion: no-preference) { ... }` blocks, leaving what always applies. */
  const withoutMotionBlocks = css.replace(
    /@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n {2}\}\n/g,
    '',
  );

  it('moves things (lift, shimmer sweep, card rise) only when reduced motion is NOT requested', () => {
    expect(css).toMatch(/prefers-reduced-motion: no-preference/);
    expect(withoutMotionBlocks).not.toMatch(/translateY\(-/);
    expect(withoutMotionBlocks).not.toMatch(/\.fx-shimmer:hover::after/);
  });

  it('turns all remaining animation off when reduced motion is requested', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition-duration: 0\.01ms/);
  });

  it('glows are stronger in dark mode than in light mode', () => {
    const alpha = (theme: string) =>
      Number(new RegExp(`\\[data-theme='${theme}'\\] \\{\\s*--glow-a: ([\\d.]+);`).exec(css)?.[1]);
    expect(alpha('dark')).toBeGreaterThan(alpha('light'));
  });
});
