// @vitest-environment jsdom
import { PreferencesProvider } from '@portfolio/ui';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CustomCursor, followStep } from './effects/CustomCursor';
import { ParticleBackground } from './effects/ParticleBackground';
import { stubBrowser } from './test-utils';

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.classList.remove('custom-cursor');
});

const withPrefs = (ui: React.ReactElement) =>
  render(<PreferencesProvider>{ui}</PreferencesProvider>);

describe('CustomCursor', () => {
  it('appears only on desktop-style devices (mouse that can hover)', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    const { container } = withPrefs(<CustomCursor />);
    expect(container.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
  });

  it('never blocks clicks, text selection or keyboard use: it cannot receive pointer events', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    const { container } = withPrefs(<CustomCursor />);
    for (const el of container.querySelectorAll('[aria-hidden="true"]')) {
      expect(el.className).toContain('pointer-events-none');
    }
  });

  it('is off on touch screens and phones', () => {
    stubBrowser({ desktop: false, reducedMotion: false });
    const { container } = withPrefs(<CustomCursor />);
    expect(container.innerHTML).toBe('');
    expect(document.documentElement.classList.contains('custom-cursor')).toBe(false);
  });

  it('with reduced motion it stays visible but stops trailing and animating', () => {
    stubBrowser({ desktop: true, reducedMotion: true });
    const { container } = withPrefs(<CustomCursor />);
    const parts = container.querySelectorAll('[aria-hidden="true"]');
    expect(parts).toHaveLength(2);
    for (const el of parts) expect(el.className).toContain('transition-none');
  });

  it('does not run an animation loop with reduced motion', () => {
    stubBrowser({ desktop: true, reducedMotion: true });
    const raf = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', raf);
    withPrefs(<CustomCursor />);
    expect(raf).not.toHaveBeenCalled();
  });

  it('the ring eases toward the mouse normally, and sticks to it with reduced motion', () => {
    expect(followStep(0, 100, false)).toBeCloseTo(18);
    expect(followStep(90, 100, false)).toBeGreaterThan(90);
    expect(followStep(90, 100, false)).toBeLessThan(100);
    expect(followStep(0, 100, true)).toBe(100);
  });

  it('keeps the normal arrow until the custom cursor has really appeared, then hides it', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    const { container } = withPrefs(<CustomCursor />);
    const hidden = () => document.documentElement.classList.contains('custom-cursor');
    expect(hidden()).toBe(false); // nothing has moved yet: the visitor still has a cursor
    fireEvent.pointerMove(window, { clientX: 40, clientY: 60, pointerType: 'mouse' });
    expect(hidden()).toBe(true);
    const dot = container.querySelector<HTMLElement>('[data-custom-cursor="dot"]');
    expect(dot?.style.opacity).toBe('1');
    expect(dot?.style.transform).toContain('40px, 60px');
  });

  it('is anchored to the physical top-left corner, so it is not pushed off-screen in right-to-left languages', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    document.documentElement.dir = 'rtl';
    const { container } = withPrefs(<CustomCursor />);
    for (const el of container.querySelectorAll<HTMLElement>('[data-custom-cursor]')) {
      expect(el.style.left).toBe('0px');
      expect(el.style.top).toBe('0px');
      expect(el.className).not.toMatch(/(^|\s)(start|end)-/); // logical insets would flip in Arabic
    }
    document.documentElement.dir = 'ltr';
  });

  it('never hides the normal arrow for touch input', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    withPrefs(<CustomCursor />);
    fireEvent.pointerMove(window, { clientX: 5, clientY: 5, pointerType: 'touch' });
    expect(document.documentElement.classList.contains('custom-cursor')).toBe(false);
  });

  it('keeps the normal text cursor over a text field', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    const { container } = withPrefs(
      <>
        <CustomCursor />
        <input aria-label="name" />
      </>,
    );
    fireEvent.pointerMove(container.querySelector('input') as HTMLElement, {
      clientX: 5,
      clientY: 5,
      pointerType: 'mouse',
    });
    expect(document.documentElement.classList.contains('custom-cursor')).toBe(false);
    expect(container.querySelector<HTMLElement>('[data-custom-cursor="dot"]')?.style.opacity).toBe(
      '0',
    );
  });

  it('restores the normal cursor when it goes away', () => {
    stubBrowser({ desktop: true, reducedMotion: false });
    const view = withPrefs(<CustomCursor />);
    fireEvent.pointerMove(window, { clientX: 1, clientY: 1, pointerType: 'mouse' });
    expect(document.documentElement.classList.contains('custom-cursor')).toBe(true);
    view.unmount();
    expect(document.documentElement.classList.contains('custom-cursor')).toBe(false);
  });
});

describe('ParticleBackground', () => {
  it('is decorative: hidden from screen readers and unable to catch clicks', () => {
    stubBrowser({ reducedMotion: false });
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const { container } = withPrefs(<ParticleBackground />);
    const canvas = container.querySelector('canvas');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    expect(canvas?.className).toContain('pointer-events-none');
  });

  it('animates normally, and stops its loop when it goes away', () => {
    stubBrowser({ reducedMotion: false });
    const raf = vi.fn(() => 42);
    const cancel = vi.fn();
    vi.stubGlobal('requestAnimationFrame', raf);
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const view = withPrefs(<ParticleBackground />);
    expect(raf).toHaveBeenCalled();
    view.unmount();
    expect(cancel).toHaveBeenCalledWith(42);
  });

  it('draws one still picture and never animates when reduced motion is requested', () => {
    stubBrowser({ reducedMotion: true });
    const raf = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', raf);
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    withPrefs(<ParticleBackground />);
    expect(raf).not.toHaveBeenCalled();
  });
});
