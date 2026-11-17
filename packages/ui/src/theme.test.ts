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
  /** Removes every `@media (prefers-reduced-motion: no-preference) { ... }` block (brace-matched), leaving what always applies. */
  function stripMotionBlocks(source: string): string {
    const marker = '@media (prefers-reduced-motion: no-preference)';
    let out = source;
    for (let at = out.indexOf(marker); at !== -1; at = out.indexOf(marker)) {
      let depth = 0;
      let end = out.indexOf('{', at);
      for (; end < out.length; end++) {
        if (out[end] === '{') depth++;
        if (out[end] === '}' && --depth === 0) break;
      }
      out = out.slice(0, at) + out.slice(end + 1);
    }
    return out;
  }
  const withoutMotionBlocks = stripMotionBlocks(css);

  it('moves things (lift, card rise, breathing glow) only when reduced motion is NOT requested', () => {
    expect(css).toMatch(/prefers-reduced-motion: no-preference/);
    expect(withoutMotionBlocks).not.toMatch(/translateY\(-/);
    expect(withoutMotionBlocks).not.toMatch(/animation: neon-breathe/);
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

/** Neon buttons draw accent text over a faint accent tint (10% at rest, 18% on hover), blended like CSS does. */
function mix(top: string, base: string, amount: number): string {
  const channel = (i: number) =>
    Math.round(
      parseInt(top.slice(i, i + 2), 16) * amount +
        parseInt(base.slice(i, i + 2), 16) * (1 - amount),
    )
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** Reads the tint percentages the CSS uses for a theme, e.g. `--tint: 8%` becomes 0.08. */
function tintsFor(theme: string): { rest: number; hover: number } {
  const block = new RegExp(`\\[data-theme='${theme}'\\] \\{[^}]*\\}`).exec(css)?.[0] ?? '';
  const pct = (name: string) => Number(new RegExp(`--${name}: (\\d+)%`).exec(block)?.[1]) / 100;
  return { rest: pct('tint'), hover: pct('tint-hover') };
}

describe.each(COMBOS)('%s / %s neon buttons', (theme, palette) => {
  const tokens = tokensFor(theme, palette);
  const tints = tintsFor(theme);
  it('has tint values', () => {
    expect(tints.rest).toBeGreaterThan(0);
    expect(tints.hover).toBeGreaterThan(tints.rest);
  });
  it.each(['primary', 'secondary'] as const)(
    '%s text stays readable (4.5:1) on its own tint',
    (accent) => {
      for (const base of ['background', 'surface'] as const) {
        for (const amount of [tints.rest, tints.hover]) {
          const accentHex = tokens[accent] as string;
          const tinted = mix(accentHex, tokens[base] as string, amount);
          expect(
            contrast(accentHex, tinted),
            `${accent} on ${base} at ${amount}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );
});

describe('both palette colors are visible in the styles', () => {
  it('neon borders and card edges are a gradient between the two accents, not a single color', () => {
    expect(css).toMatch(
      /\.fx-neon::before,\s*\.fx-card::before \{[^}]*linear-gradient\(135deg, var\(--fx, var\(--primary\)\), var\(--fx-2, var\(--secondary\)\)\)/,
    );
    expect(css).toMatch(/--fx-2: var\(--secondary\)/);
    expect(css).toMatch(/\.fx-neon-2 \{[^}]*--fx-2: var\(--primary\)/); // the outline variant leads with the second color
  });
  it('the glow carries the second accent too', () => {
    expect(css).toMatch(/rgb\(var\(--fx2-rgb\)/);
  });
  it('gradient titles fit the text width, otherwise the second color is never reached', () => {
    expect(css).toMatch(/\.fx-title \{[^}]*width: fit-content/);
  });
  it('gradient titles go from the first to the second color and fall back to normal text in high-contrast mode', () => {
    expect(css).toMatch(
      /\.fx-title \{[^}]*linear-gradient\(90deg, var\(--primary\), var\(--secondary\)\)/,
    );
    expect(css).toMatch(/forced-colors: active\) \{\s*\.fx-title \{[^}]*color: CanvasText/);
  });
});

describe.each(COMBOS)('%s / %s status colors', (theme, palette) => {
  const tokens = tokensFor(theme, palette);
  it.each(['status-done', 'status-progress', 'status-planned', 'status-failed'])(
    '%s stays readable (4.5:1) on its own tint over the card',
    (name) => {
      const color = tokens[name] as string;
      expect(color, name).toBeDefined();
      for (const base of ['background', 'surface'] as const) {
        const tinted = mix(color, tokens[base] as string, 0.14);
        expect(contrast(color, tinted), `${name} on ${base}`).toBeGreaterThanOrEqual(4.5);
      }
    },
  );
  it('the two accents of the palette are clearly different colors (hue apart)', () => {
    const hue = (hex: string): number => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
        number,
        number,
        number,
      ];
      const max = Math.max(r, g, b);
      const d = max - Math.min(r, g, b);
      const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return (h * 60 + 360) % 360;
    };
    const apart = Math.abs(hue(tokens['primary'] as string) - hue(tokens['secondary'] as string));
    expect(Math.min(apart, 360 - apart)).toBeGreaterThanOrEqual(
      palette === 'amber-orange' ? 20 : 40,
    );
  });
});
