// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../pages/HomePage';
import { AboutPage } from '../pages/AboutPage';
import { stubBrowser, withProviders } from '../test-utils';
import { personJsonLd, serializeJsonLd } from './PersonJsonLd';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const t = (en: string, ar = '') => ({ en, ar });
const item = (id: string, data: Record<string, unknown>) => ({ id, sortOrder: 0, media: [], data });
const serve = (byType: Record<string, unknown[]>) =>
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({ items: byType[/content\/(\w+)/.exec(url)?.[1] ?? ''] ?? [] }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    ),
  );

describe('structured data', () => {
  it('describes the person, leaving out what is not known', () => {
    expect(personJsonLd({ name: 'Fatima Hasan', sameAs: [] })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Fatima Hasan',
    });
    expect(
      personJsonLd({
        name: 'F',
        jobTitle: 'Developer',
        siteUrl: 'https://x.example',
        sameAs: ['https://github.com/f'],
      }),
    ).toMatchObject({
      jobTitle: 'Developer',
      url: 'https://x.example/',
      image: 'https://x.example/portrait.webp',
      sameAs: ['https://github.com/f'],
    });
  });
  it('can never close the script tag early', () => {
    expect(serializeJsonLd({ name: '</script><b>' })).not.toContain('</script>');
    expect(JSON.parse(serializeJsonLd({ name: '</script>' }))).toEqual({ name: '</script>' });
  });
  it('puts the name, first job title and public profiles on the Home page', async () => {
    serve({
      site_setting: [
        item('1', { key: 'display_name', value: t('Fatima Hasan') }),
        item('2', { key: 'hero_titles', values: [t('Software Developer')] }),
      ],
      contact_link: [
        item('a', { kind: 'github', label: t('GitHub'), value: 'https://github.com/f' }),
        item('b', { kind: 'email', label: t('Email'), value: 'me@example.com' }),
      ],
    });
    render(
      withProviders(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => {
      const script = document.querySelector('script[type="application/ld+json"]');
      const data = JSON.parse(script?.textContent ?? '{}') as Record<string, unknown>;
      expect(data).toMatchObject({
        '@type': 'Person',
        name: 'Fatima Hasan',
        jobTitle: 'Software Developer',
        sameAs: ['https://github.com/f'],
      });
    });
    expect(document.body.textContent).not.toContain('me@example.com'); // the email is never put in structured data
  });
});

describe('page descriptions', () => {
  it("gives each page its own description with the owner's name, in the visitor's language", async () => {
    serve({
      site_setting: [item('1', { key: 'display_name', value: t('Fatima Hasan', 'فاطمة حسن') })],
    });
    render(
      withProviders(
        <MemoryRouter>
          <AboutPage />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => {
      expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
        'About Fatima Hasan: background, focus and CV download.',
      );
    });
    cleanup();
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    render(
      withProviders(
        <MemoryRouter>
          <AboutPage />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => {
      expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
        'نبذة عن فاطمة حسن: الخلفية والتركيز وتحميل السيرة الذاتية.',
      );
    });
  });
  it("uses the owner's intro on the Home page", async () => {
    serve({ site_setting: [item('1', { key: 'hero_intro', value: t('I build things.') })] });
    render(
      withProviders(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => {
      expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
        'I build things.',
      );
    });
  });
  it('falls back to the built-in description', async () => {
    serve({});
    render(
      withProviders(
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>,
      ),
    );
    await waitFor(() => {
      expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(
        /Portfolio of Fatima Hasan/,
      );
    });
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
  });
});
