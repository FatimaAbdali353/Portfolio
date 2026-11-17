// @vitest-environment jsdom
import { PreferencesProvider } from '@portfolio/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { StyleGuide } from './pages/StyleGuide';

beforeEach(() => {
  localStorage.clear();
});
afterEach(cleanup);

const renderGuide = () =>
  render(
    <PreferencesProvider>
      <StyleGuide />
    </PreferencesProvider>,
  );

describe('Style guide page', () => {
  it('has no automated accessibility violations (structure, names, roles)', async () => {
    const { container } = renderGuide();
    // Color contrast is verified from the real token values in packages/ui/src/theme.test.ts (jsdom cannot compute it).
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  it('has a skip link and a main landmark', () => {
    renderGuide();
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe(
      '#main',
    );
    expect(screen.getByRole('main').id).toBe('main');
  });

  it('shows all four theme and palette combinations', () => {
    const { container } = renderGuide();
    const combos = [...container.querySelectorAll('section[data-theme]')].map(
      (s) => `${s.getAttribute('data-theme')}/${s.getAttribute('data-palette')}`,
    );
    expect(combos.sort()).toEqual([
      'dark/amber-orange',
      'dark/purple-pink',
      'light/amber-orange',
      'light/purple-pink',
    ]);
  });

  it('switches the whole interface to Arabic and right-to-left', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('link', { name: 'تخطَّ إلى المحتوى الرئيسي' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('دليل الأسلوب');
  });

  it('sets a page title in the "Name | Portfolio" format', () => {
    renderGuide();
    expect(document.title).toBe('Style guide · Your Name | Portfolio');
  });
});
