import { TECH_ICON_KEYS } from '@portfolio/types';
import { describe, expect, it } from 'vitest';
import { techIcon } from './components/techIcons';

describe('technology logos', () => {
  const fallback = techIcon('no-such-technology');

  it('every logo the dashboard offers has a picture on the website (none falls back to the plain code symbol)', () => {
    const without = TECH_ICON_KEYS.filter((key) => techIcon(key) === fallback);
    expect(without).toEqual([]);
  });

  it('lists each logo only once', () => {
    expect(new Set(TECH_ICON_KEYS).size).toBe(TECH_ICON_KEYS.length);
  });

  it('knows the logos of the skills and technologies added so far', () => {
    for (const key of [
      'github',
      'unity',
      'aws',
      'amazons3',
      'plsql',
      'oracle',
      'winforms',
      'ajax',
      'signalr',
      'css',
      'html',
      'sql',
      'tailwindcss',
      'vite',
      'visualstudio',
      'restapi',
      'file',
    ]) {
      expect(TECH_ICON_KEYS).toContain(key);
      expect(techIcon(key)).not.toBe(fallback);
    }
  });

  it('shows the plain code symbol for a name it does not know, and when there is none', () => {
    expect(techIcon(undefined)).toBe(fallback);
    expect(techIcon('')).toBe(fallback);
  });
});
