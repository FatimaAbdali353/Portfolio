import { publishSchemas } from '@portfolio/types';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  LEGACY_OWNER,
  parsePeriod,
  parseSqlRows,
  planLegacyImport,
  slug,
  suggestCategories,
} from './legacy-import';

describe('parseSqlRows', () => {
  const sql =
    "INSERT INTO `t` VALUES (1,'It''s \\'quoted\\' (and; tricky)',NULL,'line1\\nline2'),(2,'a,b',7,'');\nINSERT INTO `u` VALUES (9);";
  it('reads numbers, NULL, escapes and quotes without being fooled by commas, brackets or semicolons', () => {
    expect(parseSqlRows(sql, 't')).toEqual([
      [1, "It's 'quoted' (and; tricky)", null, 'line1\nline2'],
      [2, 'a,b', 7, ''],
    ]);
  });
  it('reads only the requested table, and returns nothing for a missing one', () => {
    expect(parseSqlRows(sql, 'u')).toEqual([[9]]);
    expect(parseSqlRows(sql, 'missing')).toEqual([]);
  });
  it('handles Arabic and emoji text', () => {
    expect(parseSqlRows("INSERT INTO `t` VALUES (1,'مرحبا 👋');", 't')).toEqual([[1, 'مرحبا 👋']]);
  });
});

describe('helpers', () => {
  it('turns a period into real dates (first and last day)', () => {
    expect(parsePeriod('Feb 2026 – May 2026')).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-05-31',
    });
    expect(parsePeriod('Sep 2024 – May 2026')).toEqual({
      startDate: '2024-09-01',
      endDate: '2026-05-31',
    });
    expect(parsePeriod('Feb 2024 – Feb 2024')).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    }); // leap year
    expect(parsePeriod('Aug 2025')).toEqual({ startDate: '2025-08-01' });
    expect(parsePeriod('sometime')).toBeNull();
  });
  it('makes simple icon keys', () => {
    expect(slug('C#')).toBe('csharp');
    expect(slug('ASP.NET Core MVC')).toBe('aspnet');
    expect(slug('PostgreSQL')).toBe('postgresql');
  });
  it('suggests project categories from the text', () => {
    expect(suggestCategories('A native iOS app')).toEqual(['Mobile']);
    expect(suggestCategories('Odoo ERP modules')).toEqual(['ERP']);
    expect(suggestCategories('web and desktop application')).toEqual(['Desktop', 'Web']);
    expect(suggestCategories('something')).toEqual(['Software']);
  });
});

const fixture = [
  "INSERT INTO `technologies` VALUES (1,'C#'),(2,'Swift'),(3,'Mystery');",
  "INSERT INTO `projects` VALUES (1,'Shop','A web shop. It sells things.','http://img/cover.png');",
  "INSERT INTO `project_images` VALUES (1,1,'http://img/a.png'),(2,1,'http://img/b.png');",
  'INSERT INTO `project_technologies` VALUES (1,1),(1,3);',
  "INSERT INTO `experience` VALUES (1,'Intern','Acme','Feb 2026 – May 2026','Internship','A','x');",
  "INSERT INTO `experience_bullets` VALUES (1,1,'Did A'),(2,1,'Did B');",
].join('\n');

describe('planLegacyImport', () => {
  const plan = planLegacyImport(fixture);
  const of = (type: string) => plan.filter((p) => p.type === type);

  it('plans every kind of content', () => {
    expect(of('project')).toHaveLength(1);
    expect(of('experience')).toHaveLength(1);
    expect(of('skill')).toHaveLength(3);
    expect(of('skill_category')).toHaveLength(4);
    expect(of('contact_link')).toHaveLength(3);
    expect(of('site_setting').map((s) => s.identity)).toContain('hero_titles');
  });
  it('keeps the screenshot order and puts the cover first without repeating it', () => {
    expect(of('project')[0]?.imageUrls).toEqual([
      'http://img/cover.png',
      'http://img/a.png',
      'http://img/b.png',
    ]);
  });
  it('maps experience details and never invents Arabic', () => {
    const e = of('experience')[0]?.data as {
      type: string;
      startDate: string;
      responsibilities: { en: string; ar: string };
      role: { en: string; ar: string };
    };
    expect(e.type).toBe('internship');
    expect(e.startDate).toBe('2026-02-01');
    expect(e.responsibilities).toEqual({ en: 'Did A\nDid B', ar: '' });
    expect(e.role.ar).toBe('');
  });
  it('files unknown technologies under Tools & Platforms', () => {
    const mystery = of('skill').find((s) => s.identity === 'Mystery');
    expect((mystery?.data as { categoryId: string }).categoryId).toBe('Tools & Platforms');
  });
  it('every planned item passes the real publishing rules (except skills, which need real category ids)', () => {
    for (const item of plan.filter((p) => p.type !== 'skill')) {
      const result = publishSchemas[item.type].safeParse(item.data);
      expect(result.success, `${item.type} ${item.identity}`).toBe(true);
    }
  });
  it('uses only text from the owner (name and links) for the identity settings', () => {
    const name = of('site_setting').find((s) => s.identity === 'display_name')?.data as {
      value: { en: string; ar: string };
    };
    expect(name.value).toEqual({ en: LEGACY_OWNER.displayName, ar: '' });
  });
});

const dump = join(process.cwd(), 'legacy', 'backup.sql');
describe.skipIf(!existsSync(dump))('the real old database dump', () => {
  const plan = planLegacyImport(readFileSync(dump, 'utf8'));
  it('contains the expected amount of content', () => {
    expect(plan.filter((p) => p.type === 'project')).toHaveLength(6);
    expect(plan.filter((p) => p.type === 'experience')).toHaveLength(3);
    expect(plan.filter((p) => p.type === 'skill')).toHaveLength(20);
    expect(
      plan.filter((p) => p.type === 'project').reduce((n, p) => n + (p.imageUrls?.length ?? 0), 0),
    ).toBeGreaterThan(50);
  });
  it('every project and experience can be published', () => {
    for (const item of plan.filter((p) => p.type === 'project' || p.type === 'experience')) {
      expect(publishSchemas[item.type].safeParse(item.data).success, item.identity).toBe(true);
    }
  });
  it('every project has technologies and screenshots', () => {
    for (const p of plan.filter((x) => x.type === 'project')) {
      expect(
        (p.data as { technologies: unknown[] }).technologies.length,
        p.identity,
      ).toBeGreaterThan(0);
      expect(p.imageUrls?.length ?? 0, p.identity).toBeGreaterThan(0);
    }
  });
});
