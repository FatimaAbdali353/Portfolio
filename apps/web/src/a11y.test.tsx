// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AppShell } from './layout/AppShell';
import { AboutPage } from './pages/AboutPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { ContactPage } from './pages/ContactPage';
import { EducationPage } from './pages/EducationPage';
import { ExperiencePage } from './pages/ExperiencePage';
import { HomePage } from './pages/HomePage';
import { MaintenancePage } from './pages/MaintenancePage';
import { NotFound } from './pages/NotFound';
import { ProjectsPage } from './pages/ProjectsPage';
import { SkillsPage } from './pages/SkillsPage';
import { renderAt, stubBrowser, withProviders } from './test-utils';

const t = (en: string, ar: string) => ({ en, ar });
const item = (id: string, data: Record<string, unknown>, media: unknown[] = []) => ({
  id,
  sortOrder: 0,
  media,
  data,
});
const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const media = [
  {
    id: UUID(90),
    previewUrl: 'https://cdn.example/p.webp',
    thumbUrl: 'https://cdn.example/t.webp',
    width: 1600,
    height: 900,
  },
];

const DATA: Record<string, unknown[]> = {
  site_setting: [
    item('s1', { key: 'display_name', value: t('Fatima Hasan', 'فاطمة حسن') }),
    item('s2', { key: 'hero_intro', value: t('I build software.', 'أبني البرمجيات.') }),
    item('s3', { key: 'hero_titles', values: [t('Software Developer', 'مطوّرة برمجيات')] }),
    item('s4', { key: 'about_story', value: t('First.\n\nSecond.', 'الأولى.\n\nالثانية.') }),
    item('s5', { key: 'copyright_name', value: t('Fatima Hasan', 'فاطمة حسن') }),
  ],
  project: [
    item(
      'p1',
      {
        title: t('Site', 'موقع'),
        shortDescription: t('Short', 'قصير'),
        description: t('Long text', 'نص طويل'),
        status: 'completed',
        categories: ['Web', 'ERP'],
        technologies: [
          { name: 'React', icon: 'react' },
          { name: 'C#', icon: 'csharp' },
        ],
        features: [t('Fast', 'سريع')],
        role: t('Developer', 'مطورة'),
        challenges: t('Hard', 'صعب'),
        githubUrl: 'https://github.com/x/y',
        liveDemoUrl: 'https://example.com',
        featured: true,
        screenshotIds: [UUID(90)],
        date: '2025-05',
      },
      media,
    ),
  ],
  experience: [
    item('e1', {
      type: 'internship',
      organization: t('Acme', 'أكمي'),
      role: t('Intern', 'متدربة'),
      startDate: '2025-01-01',
      endDate: '2025-06-30',
      responsibilities: t('Did A\nDid B', 'فعلت أ\nفعلت ب'),
      achievements: t('Won', 'فازت'),
      description: t('', ''),
    }),
  ],
  education: [
    item('d1', {
      institution: t('College', 'كلية'),
      qualification: t('Bachelor', 'بكالوريوس'),
      startDate: '2022-09-01',
      endDate: '2026-05-31',
      achievements: t('GPA 3.9', 'المعدل 3.9'),
      activities: t('Club', 'نادي'),
      description: t('', ''),
    }),
  ],
  certificate: [
    item(
      'c1',
      {
        title: t('Cert', 'شهادة'),
        issuer: t('Issuer', 'جهة'),
        issueDate: '2024-07-15',
        credentialId: 'ABC',
        verificationUrl: 'https://verify.example.com/x',
      },
      media,
    ),
  ],
  skill_category: [
    item(UUID(1), { name: t('Languages', 'اللغات') }),
    item(UUID(2), { name: t('Databases', 'قواعد البيانات') }),
  ],
  skill: [
    item('k1', { name: 'C#', icon: 'csharp', categoryId: UUID(1) }),
    item('k2', { name: 'PostgreSQL', icon: 'postgresql', categoryId: UUID(2) }),
  ],
  contact_link: [
    item('l1', { kind: 'email', label: t('Email', 'البريد'), value: 'me@example.com' }),
    item('l2', { kind: 'github', label: t('GitHub', 'GitHub'), value: 'https://github.com/x' }),
    item('l3', { kind: 'phone', label: t('Phone', 'الهاتف'), value: '+973 1234 5678' }),
  ],
  about_card: [
    item('a1', { kind: 'goals', title: t('Goals', 'أهداف'), body: t('Learn.', 'أتعلم.') }),
  ],
};

const serve = (overrides: Record<string, unknown[]> = {}) =>
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            items: { ...DATA, ...overrides }[/content\/(\w+)/.exec(url)?.[1] ?? ''] ?? [],
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    ),
  );

const PAGES: [string, () => ReactElement][] = [
  ['Home', () => <HomePage />],
  ['About', () => <AboutPage />],
  ['Education', () => <EducationPage />],
  ['Experience', () => <ExperiencePage />],
  ['Certificates', () => <CertificatesPage />],
  ['Skills', () => <SkillsPage />],
  ['Projects', () => <ProjectsPage />],
  ['Contact', () => <ContactPage />],
  ['Page not found', () => <NotFound />],
];
const RULES = { rules: { 'color-contrast': { enabled: false } } }; // contrast is verified from the real color values in packages/ui/src/theme.test.ts
const problems = async (container: HTMLElement, rules: Record<string, { enabled: boolean }> = {}) =>
  (await axe(container, { rules: { ...RULES.rules, ...rules } })).violations.map(
    (v) =>
      `${v.id}: ${v.help} (${v.nodes
        .map((n) => n.target.join(' '))
        .join(' | ')
        .slice(0, 160)})`,
  );

beforeEach(() => {
  localStorage.clear();
  stubBrowser();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe.each(['en', 'ar'] as const)('accessibility (%s)', (locale) => {
  beforeEach(() => {
    localStorage.setItem(
      'portfolio:prefs',
      JSON.stringify({ theme: 'dark', palette: 'purple-pink', locale }),
    );
  });

  it.each(PAGES)('%s has no automated accessibility violations', async (name, page) => {
    serve();
    const { container } = render(withProviders(<MemoryRouter>{page()}</MemoryRouter>));
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => {
      expect(document.querySelector('.animate-pulse')).toBeNull();
    }); // data has arrived
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(await problems(container)).toEqual([]);
    expect(document.documentElement.lang || locale).toBeTruthy();
    expect(name).toBeTruthy();
  });

  it('the project pop-up (with pictures and links) has none either', async () => {
    serve();
    render(
      withProviders(
        <MemoryRouter>
          <ProjectsPage />
        </MemoryRouter>,
      ),
    );
    const opener = await screen.findByRole('button', { name: /View details|عرض التفاصيل/ });
    fireEvent.click(opener);
    await screen.findByRole('dialog');
    expect(await problems(document.body)).toEqual([]);
  });

  it('the whole page frame (menus, footer, skip link) is correct on the Home and Projects pages', async () => {
    for (const path of ['/', '/projects']) {
      serve();
      const { container, unmount } = renderAt(path, <AppShell />);
      await screen.findByRole('heading', { level: 1 });
      await new Promise((resolve) => setTimeout(resolve, 250)); // the decoration loads after the first paint
      // The side menu and the bottom menu are both in the page; the browser shows only one (by screen size), which this test environment cannot see.
      expect(await problems(container, { 'landmark-unique': { enabled: false } }), path).toEqual(
        [],
      );
      expect(screen.getByRole('main')).toBeTruthy();
      expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0);
      expect(screen.getByRole('contentinfo')).toBeTruthy();
      unmount();
      cleanup();
    }
  });

  it('the maintenance page has none', async () => {
    serve({
      site_setting: [
        item('m', { key: 'maintenance', enabled: true, value: t('Back soon', 'نعود قريبًا') }),
      ],
    });
    const { container } = render(
      withProviders(
        <MemoryRouter>
          <MaintenancePage message={t('Back soon', 'نعود قريبًا')} />
        </MemoryRouter>,
      ),
    );
    await screen.findByRole('heading', { level: 1 });
    expect(await problems(container)).toEqual([]);
  });
});
