import { describe, expect, it } from 'vitest';
import { TYPES } from './content/config';
import { describeEntry } from './content/describe';
import { buildPayload } from './content/payload';

describe('buildPayload', () => {
  const fields = TYPES.experience.fields({});

  it('leaves out optional values that were left empty, so an empty date is never sent', () => {
    const out = buildPayload(fields, {
      role: { en: 'Dev', ar: '' },
      organization: { en: 'Acme', ar: '' },
      type: '',
      startDate: '2026-01-01',
      endDate: '',
      responsibilities: { en: '', ar: '' },
      achievements: { en: '', ar: '' },
      description: { en: '', ar: '' },
    });
    expect('endDate' in out).toBe(false);
    expect('type' in out).toBe(false);
    expect(out['startDate']).toBe('2026-01-01');
  });

  it('keeps fields the form does not show, such as screenshot ids', () => {
    const out = buildPayload(TYPES.project.fields({}), {
      ...TYPES.project.blank(),
      screenshotIds: ['a', 'b'],
    });
    expect(out['screenshotIds']).toEqual(['a', 'b']);
  });

  it('drops blank technology and feature rows and trims names', () => {
    const out = buildPayload(TYPES.project.fields({}), {
      ...TYPES.project.blank(),
      technologies: [
        { name: ' React ', icon: 'react' },
        { name: '  ', icon: 'php' },
        { name: 'Go', icon: '' },
      ],
      features: [
        { en: 'One', ar: '' },
        { en: '', ar: '' },
      ],
    });
    expect(out['technologies']).toEqual([{ name: 'React', icon: 'react' }, { name: 'Go' }]);
    expect(out['features']).toEqual([{ en: 'One', ar: '' }]);
  });

  it('always sends both languages for translated fields, and a real boolean for checkboxes', () => {
    const out = buildPayload(TYPES.project.fields({}), {
      title: { en: 'Only English' },
      featured: undefined,
    });
    expect(out['title']).toEqual({ en: 'Only English', ar: '' });
    expect(out['featured']).toBe(false);
  });
});

describe('describeEntry', () => {
  it('names each kind of item readably', () => {
    const entry = (
      type: Parameters<typeof describeEntry>[0]['type'],
      data: Record<string, unknown>,
    ) => ({ type, draft: data, published: null });
    expect(
      describeEntry(
        entry('project', {
          title: { en: 'Site', ar: '' },
          status: 'in_progress',
          categories: ['Web'],
        }),
      ),
    ).toEqual({ title: 'Site', subtitle: 'in progress · Web' });
    expect(
      describeEntry(
        entry('experience', { role: { en: 'Dev', ar: '' }, organization: { en: 'Acme', ar: '' } }),
      ),
    ).toEqual({ title: 'Dev', subtitle: 'Acme' });
    expect(
      describeEntry(entry('skill', { name: 'C#', categoryId: 'c1' }), (id) =>
        id === 'c1' ? 'Languages' : '',
      ),
    ).toEqual({ title: 'C#', subtitle: 'Languages' });
    expect(describeEntry(entry('site_setting', { key: 'hero_titles' })).title).toBe(
      'Rotating job titles',
    );
    expect(describeEntry(entry('project', {})).title).toBe('(untitled)');
  });
  it('prefers the draft over the published copy', () => {
    expect(
      describeEntry({
        type: 'skill_category',
        draft: { name: { en: 'New', ar: '' } },
        published: { name: { en: 'Old', ar: '' } },
      }).title,
    ).toBe('New');
  });
});
