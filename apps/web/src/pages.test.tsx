// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Footer } from './layout/Footer';
import { CertificatesPage } from './pages/CertificatesPage';
import { ContactPage } from './pages/ContactPage';
import { EducationPage } from './pages/EducationPage';
import { SkillsPage } from './pages/SkillsPage';
import { stubBrowser, withProviders } from './test-utils';

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const t = (en: string, ar = '') => ({ en, ar });
const entry = (
  id: string,
  data: Record<string, unknown>,
  sortOrder = 0,
  media: unknown[] = [],
) => ({
  id,
  sortOrder,
  media,
  data,
});
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Answers each `/api/content/<type>` request with the items given for that type. */
function serve(byType: Record<string, unknown[]>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      const type = /\/api\/content\/(\w+)/.exec(url)?.[1] ?? '';
      return Promise.resolve(
        new Response(JSON.stringify({ items: byType[type] ?? [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }),
  );
}
const show = (ui: ReactElement) => render(withProviders(ui));

describe('EducationPage', () => {
  it('shows a timeline newest first with dates, duration and bullets', async () => {
    serve({
      education: [
        entry('a', {
          institution: t('Old College'),
          qualification: t('Diploma'),
          startDate: '2018-09-01',
          endDate: '2020-06-30',
          achievements: t(''),
          activities: t(''),
          description: t(''),
        }),
        entry('b', {
          institution: t('Bahrain Polytechnic'),
          qualification: t('Bachelor of ICT'),
          startDate: '2022-09-01',
          achievements: t('Top of class\nDean list'),
          activities: t(''),
          description: t(''),
        }),
      ],
    });
    show(<EducationPage />);
    await screen.findByRole('heading', { level: 2, name: 'Bachelor of ICT' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Bachelor of ICT',
      'Diploma',
    ]);
    expect(screen.getByText(/Sep 2022 – Present/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Achievements' })).toBeTruthy();
    expect(screen.getByText('Dean list')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Activities' })).toBeNull(); // nothing written: no empty heading
    expect(document.querySelector('ol')).not.toBeNull();
  });

  it('shows the empty message when there is no education yet', async () => {
    serve({});
    show(<EducationPage />);
    expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
  });
});

describe('SkillsPage', () => {
  const categories = [
    entry(UUID(1), { name: t('Languages', 'اللغات') }, 0),
    entry(UUID(2), { name: t('Databases', 'قواعد البيانات') }, 1),
    entry(UUID(3), { name: t('Empty group') }, 2),
  ];
  const skills = [
    entry(UUID(10), { name: 'C#', icon: 'csharp', categoryId: UUID(1) }, 0),
    entry(UUID(11), { name: 'PostgreSQL', icon: 'postgresql', categoryId: UUID(2) }, 0),
  ];

  it('groups skills under their category headings and hides categories with no skills', async () => {
    serve({ skill_category: categories, skill: skills });
    show(<SkillsPage />);
    await screen.findByRole('heading', { level: 2, name: 'Languages' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Languages',
      'Databases',
    ]);
    expect(screen.queryByText('Empty group')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull(); // no levels or percentages
    expect(screen.getByText('C#')).toBeTruthy();
  });

  it('filters to one category from the list and back to All', async () => {
    serve({ skill_category: categories, skill: skills });
    show(<SkillsPage />);
    await screen.findByText('C#');
    const nav = screen.getByRole('navigation', { name: 'Skill categories' });
    const databases = within(nav).getByRole('button', { name: 'Databases' });
    fireEvent.click(databases);
    expect(databases.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('C#')).toBeNull();
    expect(screen.getByText('PostgreSQL')).toBeTruthy();
    fireEvent.click(within(nav).getByRole('button', { name: 'All' }));
    expect(screen.getByText('C#')).toBeTruthy();
  });

  it('keeps skill names left-to-right and speaks Arabic for the category list', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    serve({ skill_category: categories, skill: skills });
    show(<SkillsPage />);
    await screen.findByText('C#');
    expect(screen.getByText('C#').parentElement?.getAttribute('dir')).toBe('ltr');
    expect(screen.getByRole('navigation', { name: 'فئات المهارات' })).toBeTruthy();
    expect(screen.getAllByText('اللغات').length).toBeGreaterThan(0);
  });

  it('shows the retry state when loading fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('offline'))),
    );
    show(<SkillsPage />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});

describe('CertificatesPage', () => {
  const media = [
    {
      id: 'm',
      previewUrl: 'https://cdn/p.webp',
      thumbUrl: 'https://cdn/t.webp',
      width: 1600,
      height: 1130,
    },
  ];
  const certs = [
    entry('old', { title: t('Old cert'), issuer: t('Old Inc'), issueDate: '2022-01-15' }, 0, media),
    entry(
      'new',
      {
        title: t('New cert'),
        issuer: t('Coursera'),
        issueDate: '2025-06-01',
        credentialId: 'ABC-123',
        verificationUrl: 'https://verify.example.com/abc',
      },
      1,
      media,
    ),
  ];

  it('lists certificates newest first with issuer and date', async () => {
    serve({ certificate: certs });
    show(<CertificatesPage />);
    await screen.findByRole('heading', { level: 2, name: 'New cert' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'New cert',
      'Old cert',
    ]);
    expect(screen.getByText('Coursera')).toBeTruthy();
    expect(screen.getByText('Jun 2025')).toBeTruthy();
  });

  it('opens a preview with the large picture, details and a Verify link when a link exists', async () => {
    serve({ certificate: certs });
    show(<CertificatesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'View certificate: New cert' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('img', { name: 'Certificate: New cert' }).getAttribute('src'),
    ).toBe('https://cdn/p.webp');
    expect(within(dialog).getByText('ABC-123')).toBeTruthy();
    const verify = within(dialog).getByRole('link', { name: /Verify certificate/ });
    expect(verify.getAttribute('href')).toBe('https://verify.example.com/abc');
    expect(verify.getAttribute('rel')).toBe('noopener noreferrer');
    expect(dialog.querySelector('a[download]')).toBeNull(); // originals are never offered
  });

  it('has no Verify button when there is no verification link, and a clear note without a picture', async () => {
    serve({
      certificate: [
        entry('c', { title: t('Plain'), issuer: t('Someone'), issueDate: '2024-03-01' }),
      ],
    });
    show(<CertificatesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'View certificate: Plain' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('link')).toBeNull();
    expect(within(dialog).getByText('No preview is available for this certificate.')).toBeTruthy();
  });
});

describe('ContactPage', () => {
  const links = [
    entry('g', { kind: 'github', label: t('GitHub'), value: 'https://github.com/someone' }, 0),
    entry('p', { kind: 'phone', label: t('Phone'), value: '+973 1234 5678' }, 1),
    entry('e', { kind: 'email', label: t('Email'), value: 'me@example.com' }, 2),
    entry(
      'l',
      { kind: 'linkedin', label: t('LinkedIn'), value: 'https://www.linkedin.com/in/me' },
      3,
    ),
  ];

  it('shows the channels in a fixed order with the right links', async () => {
    serve({ contact_link: links });
    show(<ContactPage />);
    await screen.findByText('me@example.com');
    const cards = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(cards[0]).toContain('Email');
    expect(cards[1]).toContain('LinkedIn');
    expect(cards[2]).toContain('GitHub');
    expect(cards[3]).toContain('Phone');
    expect(screen.getByRole('link', { name: /Email/ }).getAttribute('href')).toBe(
      'mailto:me@example.com',
    );
    const github = screen.getByRole('link', { name: /GitHub/ });
    expect(github.getAttribute('href')).toBe('https://github.com/someone');
    expect(github.getAttribute('target')).toBe('_blank');
    expect(github.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByText('github.com/someone')).toBeTruthy(); // shown without https://
  });

  it('keeps the phone number out of the page until "Show phone number" is used', async () => {
    serve({ contact_link: links });
    show(<ContactPage />);
    await screen.findByText('me@example.com');
    expect(document.body.textContent).not.toContain('1234');
    fireEvent.click(screen.getByRole('button', { name: 'Show phone number' }));
    expect(screen.getByText('+973 1234 5678')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Phone/ }).getAttribute('href')).toBe(
      'tel:+97312345678',
    );
  });

  it('offers the CV as a download, under the channels', async () => {
    serve({ contact_link: links });
    show(<ContactPage />);
    await screen.findByText('me@example.com');
    const cv = screen.getByRole('link', { name: /Download CV/ });
    expect(cv.getAttribute('href')).toBe('/Fatima_Hasan_CV.pdf');
    expect(cv.getAttribute('download')).toBe('Fatima_Hasan_CV.pdf');
    expect(cv.getAttribute('target')).toBeNull(); // it downloads, it does not open a new tab
    expect(screen.getAllByRole('listitem')).toHaveLength(4); // the four channels stay as they were
  });

  it('shows the CV download even when there are no channels yet', async () => {
    serve({});
    show(<ContactPage />);
    expect(await screen.findByText('Nothing here yet.')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Download CV/ }).getAttribute('href')).toBe(
      '/Fatima_Hasan_CV.pdf',
    );
  });

  it('shows the empty message and speaks Arabic', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    serve({});
    show(<ContactPage />);
    expect(await screen.findByText('لا يوجد شيء هنا بعد.')).toBeTruthy();
    expect(screen.getByText('يمكنك التواصل معي عبر أيٍّ من هذه القنوات.')).toBeTruthy();
    const cv = screen.getByRole('link', { name: /تحميل السيرة الذاتية/ });
    expect(cv.getAttribute('href')).toBe('/Fatima_Hasan_CV.pdf');
    expect(screen.getByText('سيرتي الذاتية بصيغة PDF')).toBeTruthy();
  });
});

describe('Footer', () => {
  it('shows the copyright from the settings', async () => {
    serve({
      site_setting: [
        entry('1', { key: 'copyright_name', value: t('Fatima Hasan', 'فاطمة حسن') }),
        entry('2', { key: 'copyright_year', value: t('2026', '2026') }),
      ],
    });
    show(<Footer />);
    expect(await screen.findByText('© 2026 Fatima Hasan. All rights reserved.')).toBeTruthy();
  });

  it('uses the built-in name and the current year until the settings arrive', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    );
    show(<Footer />);
    expect(screen.getByText(new RegExp(`© ${new Date().getFullYear()} Fatima Hasan`))).toBeTruthy();
  });

  it('writes the Arabic line in Arabic', async () => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale: 'ar' }),
    );
    serve({
      site_setting: [entry('1', { key: 'copyright_name', value: t('Fatima Hasan', 'فاطمة حسن') })],
    });
    show(<Footer />);
    expect(await screen.findByText(/فاطمة حسن\. جميع الحقوق محفوظة\./)).toBeTruthy();
  });
});
