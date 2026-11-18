import { describe, expect, it } from 'vitest';
import { SITE, pageTitle } from './site';

describe('page titles', () => {
  it('uses the Arabic word for the site when given', () => {
    expect(pageTitle('المشاريع', 'فاطمة حسن', 'معرض الأعمال')).toBe(
      'المشاريع · فاطمة حسن | معرض الأعمال',
    );
  });
  it('uses the name from the settings when given', () => {
    expect(pageTitle('Projects', 'Someone Else')).toBe('Projects · Someone Else | Portfolio');
  });
  it('uses "Name | Portfolio" on Home and "Page · Name | Portfolio" elsewhere', () => {
    expect(SITE.title).toBe('Fatima Hasan | Portfolio');
    expect(pageTitle()).toBe('Fatima Hasan | Portfolio');
    expect(pageTitle('Projects')).toBe('Projects · Fatima Hasan | Portfolio');
  });
});
