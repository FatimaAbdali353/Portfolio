import { describe, expect, it } from 'vitest';
import { SITE, pageTitle } from './site';

describe('page titles', () => {
  it('uses "Name | Portfolio" on Home and "Page · Name | Portfolio" elsewhere', () => {
    expect(SITE.title).toBe('Your Name | Portfolio');
    expect(pageTitle()).toBe('Your Name | Portfolio');
    expect(pageTitle('Projects')).toBe('Projects · Your Name | Portfolio');
  });
});
