import { describe, expect, it } from 'vitest';
import { findMissingTranslations, getDirection, parseCsv } from './index';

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

describe('findMissingTranslations', () => {
  it('flags pairs where only one language is filled', () => {
    const data = {
      title: { en: 'Hi', ar: 'مرحبا' },
      description: { en: 'Only English', ar: '' },
      features: [{ en: '', ar: 'عربي فقط' }],
      note: { en: '', ar: '' },
    };
    expect(findMissingTranslations(data)).toEqual(['description', 'features[0]']);
  });
});
