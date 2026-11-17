import { describe, expect, it } from 'vitest';
import { getDirection, parseCsv } from './index';

describe('getDirection', () => {
  it('returns rtl for Arabic and ltr for English', () => {
    expect(getDirection('ar')).toBe('rtl');
    expect(getDirection('en')).toBe('ltr');
  });
});

describe('parseCsv', () => {
  it('trims and drops empty entries', () => {
    expect(parseCsv(' a, b ,,c ')).toEqual(['a', 'b', 'c']);
    expect(parseCsv(undefined)).toEqual([]);
  });
});
