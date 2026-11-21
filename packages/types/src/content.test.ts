import { describe, expect, it } from 'vitest';
import { draftShape, entryState, publishSchemas } from './content';

const t = (en: string, ar = '') => ({ en, ar });
const project = {
  title: t('Site'),
  shortDescription: t('Short'),
  description: t('Long'),
  status: 'completed',
  categories: [],
  technologies: [],
  features: [],
  role: t(''),
  challenges: t(''),
  githubUrl: 'https://github.com/x/y',
  liveDemoUrl: 'https://example.com',
  featured: false,
  screenshotIds: [],
};

describe('project', () => {
  it('may omit the date, and accepts YYYY-MM', () => {
    expect(publishSchemas.project.safeParse(project).success).toBe(true);
    expect(publishSchemas.project.safeParse({ ...project, date: '2025-11' }).success).toBe(true);
  });
  it('rejects a badly formatted date', () => {
    for (const bad of ['2025', '2025-11-01', 'Nov 2025', '2025/11']) {
      expect(publishSchemas.project.safeParse({ ...project, date: bad }).success, bad).toBe(false);
    }
  });
  it('still requires a valid GitHub link to publish, and no longer needs a Live Demo link', () => {
    const noGithub: Record<string, unknown> = { ...project };
    delete noGithub['githubUrl'];
    expect(publishSchemas.project.safeParse(noGithub).success).toBe(false);
    expect(publishSchemas.project.safeParse({ ...project, githubUrl: 'ftp://x' }).success).toBe(
      false,
    );
    const noDemo: Record<string, unknown> = { ...project };
    delete noDemo['liveDemoUrl'];
    expect(publishSchemas.project.safeParse(noDemo).success).toBe(true);
  });
});

describe('experience', () => {
  const experience = {
    organization: t('Nasser Centre'),
    role: t('Intern'),
    startDate: '2026-02-01',
    responsibilities: t(''),
    achievements: t(''),
    description: t(''),
  };
  it('has an optional type from a fixed list', () => {
    expect(publishSchemas.experience.safeParse(experience).success).toBe(true);
    expect(publishSchemas.experience.safeParse({ ...experience, type: 'internship' }).success).toBe(
      true,
    );
    expect(publishSchemas.experience.safeParse({ ...experience, type: 'astronaut' }).success).toBe(
      false,
    );
  });
});

describe('site settings', () => {
  it('plain settings need a value', () => {
    expect(
      publishSchemas.site_setting.safeParse({ key: 'tagline', value: t('Hello') }).success,
    ).toBe(true);
    expect(publishSchemas.site_setting.safeParse({ key: 'tagline' }).success).toBe(false);
  });
  it('hero titles need at least one title', () => {
    expect(
      publishSchemas.site_setting.safeParse({ key: 'hero_titles', values: [t('Developer')] })
        .success,
    ).toBe(true);
    expect(publishSchemas.site_setting.safeParse({ key: 'hero_titles', values: [] }).success).toBe(
      false,
    );
    expect(
      publishSchemas.site_setting.safeParse({ key: 'hero_titles', value: t('x') }).success,
    ).toBe(false);
  });
  it('rejects unknown settings', () => {
    expect(publishSchemas.site_setting.safeParse({ key: 'secret', value: t('x') }).success).toBe(
      false,
    );
  });
});

describe('drafts and states', () => {
  it('drafts may be unfinished but not contain unknown fields', () => {
    expect(
      draftShape('project').safeParse({ title: t('Only a title'), githubUrl: 'not yet' }).success,
    ).toBe(true);
    expect(draftShape('project').safeParse({ nope: 1 }).success).toBe(false);
  });
  it('reports draft, published and modified', () => {
    expect(entryState({ draft: {}, published: null })).toBe('draft');
    expect(entryState({ draft: null, published: {} })).toBe('published');
    expect(entryState({ draft: {}, published: {} })).toBe('modified');
  });
});
