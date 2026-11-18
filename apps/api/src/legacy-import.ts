import type { ContentType } from '@portfolio/types';

/**
 * Turns the owner's OLD portfolio database dump (MySQL) into content for the new site.
 * Pure functions only (no network, no database), so it is fully unit-tested. Everything it cannot know
 * (Arabic text, dates, real project links) is left empty or marked as a placeholder, never invented.
 */

type SqlValue = string | number | null;

/** Reads all rows of `INSERT INTO `table` VALUES (...),(...);` from a MySQL dump. Handles quotes, escapes and NULL. */
export function parseSqlRows(sql: string, table: string): SqlValue[][] {
  const marker = `INSERT INTO \`${table}\` VALUES `;
  const start = sql.indexOf(marker);
  if (start === -1) return [];
  let i = start + marker.length;
  const rows: SqlValue[][] = [];

  const readString = (): string => {
    let out = '';
    i++; // opening quote
    while (i < sql.length) {
      const c = sql[i] ?? '';
      if (c === '\\') {
        const next = sql[i + 1] ?? '';
        const map: Record<string, string> = { n: '\n', r: '\r', t: '\t', '0': '\0', Z: '\x1a' };
        out += map[next] ?? next;
        i += 2;
      } else if (c === "'") {
        if (sql[i + 1] === "'") {
          out += "'";
          i += 2;
        } else {
          i++;
          return out;
        }
      } else {
        out += c;
        i++;
      }
    }
    return out;
  };

  while (i < sql.length) {
    while (i < sql.length && /[\s,]/.test(sql[i] ?? '')) i++;
    if (sql[i] === ';' || i >= sql.length) break;
    if (sql[i] !== '(') break;
    i++;
    const row: SqlValue[] = [];
    while (i < sql.length && sql[i] !== ')') {
      while (/[\s,]/.test(sql[i] ?? '')) i++;
      if (sql[i] === "'") row.push(readString());
      else {
        let raw = '';
        while (i < sql.length && !/[,)]/.test(sql[i] ?? '')) raw += sql[i++] ?? '';
        row.push(raw.trim().toUpperCase() === 'NULL' ? null : Number(raw));
      }
    }
    i++; // closing parenthesis
    rows.push(row);
  }
  return rows;
}

const str = (value: SqlValue | undefined): string =>
  typeof value === 'string' ? value : String(value ?? '');
const t = (en: string, ar = '') => ({ en, ar });

export const slug = (name: string): string => {
  const known: Record<string, string> = {
    '.NET Core API': 'dotnet',
    'ASP.NET Core MVC': 'aspnet',
    'C#': 'csharp',
    'EF Core': 'efcore',
    'SQL Server': 'sqlserver',
    'OpenAI API': 'openai',
  };
  return known[name] ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '');
};

export const SKILL_CATEGORIES = [
  'Languages',
  'Frameworks & Libraries',
  'Databases',
  'Tools & Platforms',
] as const;
const CATEGORY_OF: Record<string, (typeof SKILL_CATEGORIES)[number]> = {
  'C#': 'Languages',
  Java: 'Languages',
  JavaScript: 'Languages',
  PHP: 'Languages',
  Python: 'Languages',
  Swift: 'Languages',
  SCSS: 'Languages',
  XML: 'Languages',
  '.NET Core API': 'Frameworks & Libraries',
  Angular: 'Frameworks & Libraries',
  'ASP.NET Core MVC': 'Frameworks & Libraries',
  Bootstrap: 'Frameworks & Libraries',
  'EF Core': 'Frameworks & Libraries',
  MySQL: 'Databases',
  PostgreSQL: 'Databases',
  'SQL Server': 'Databases',
  Docker: 'Tools & Platforms',
  Firebase: 'Tools & Platforms',
  Odoo: 'Tools & Platforms',
  'OpenAI API': 'Tools & Platforms',
};

const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** "Feb 2026 – May 2026" becomes the first day of the first month and the last day of the last. */
export function parsePeriod(period: string): { startDate: string; endDate?: string } | null {
  const parts = period.split(/\s*[–—-]\s*/);
  const read = (text: string | undefined) => {
    const m = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$/.exec((text ?? '').trim());
    const month = m ? MONTHS[(m[1] ?? '').toLowerCase()] : undefined;
    return m && month ? { year: Number(m[2]), month } : null;
  };
  const start = read(parts[0]);
  if (!start) return null;
  const end = read(parts[1]);
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDay = end ? new Date(Date.UTC(end.year, end.month, 0)).getUTCDate() : 0;
  return {
    startDate: `${start.year}-${pad(start.month)}-01`,
    ...(end ? { endDate: `${end.year}-${pad(end.month)}-${pad(lastDay)}` } : {}),
  };
}

export function suggestCategories(text: string): string[] {
  const rules: [RegExp, string][] = [
    [/\b(erp|odoo)\b/i, 'ERP'],
    [/\b(ios|mobile|swift)\b/i, 'Mobile'],
    [/\bdesktop\b/i, 'Desktop'],
    [/\bweb\b/i, 'Web'],
  ];
  const found = rules.filter(([re]) => re.test(text)).map(([, label]) => label);
  return found.length ? found : ['Software'];
}

const firstSentence = (text: string, max = 170): string => {
  const sentence = /^.*?[.!?](\s|$)/s.exec(text.trim())?.[0].trim() ?? text.trim();
  return sentence.length <= max ? sentence : `${sentence.slice(0, max - 1).trimEnd()}…`;
};

export interface PlannedItem {
  type: ContentType;
  /** Identity used to avoid importing the same thing twice. */
  identity: string;
  data: Record<string, unknown>;
  /** Projects only: screenshot addresses to copy into the new storage, in display order. */
  imageUrls?: string[];
}

export const PLACEHOLDER_GITHUB = 'https://github.com/FatimaAbdali353';
export const PLACEHOLDER_DEMO = 'https://example.com';

export interface LegacyOwner {
  displayName: string;
  heroTitles: string[];
  heroHeadline: string;
  heroIntro: string;
  aboutStory: string;
  email: string;
  linkedin: string;
  github: string;
  copyrightYear: string;
}

/** Text taken from the old site's code (hero, About and contact sections). */
export const LEGACY_OWNER: LegacyOwner = {
  displayName: 'Fatima Hasan',
  heroTitles: [
    'Software Developer',
    'Full-Stack Developer',
    'React Developer',
    'ASP.NET Developer',
    'ERP Odoo Developer',
  ],
  heroHeadline: 'Building ideas into real-world software.',
  heroIntro:
    'Passionate about creating modern web, mobile, and desktop applications that solve real-world problems.',
  aboutStory:
    "I'm Fatima Hasan, a Software Developer and ICT (Programming) graduate from Bahrain Polytechnic. I enjoy building full-stack web, desktop, and mobile applications that solve practical problems. My experience includes React, ASP.NET, C#, Java, Swift, SQL, and Odoo ERP development.\n\nThroughout my academic projects and internships, I have developed business systems, ERP customizations, mobile applications, and AI-assisted platforms. I enjoy learning new technologies and continuously improving my software engineering skills.",
  email: 'fatimaabdali353@gmail.com',
  linkedin: 'https://www.linkedin.com/in/fatimahasan1',
  github: 'https://github.com/FatimaAbdali353',
  copyrightYear: '2026',
};

export function planLegacyImport(sql: string, owner: LegacyOwner = LEGACY_OWNER): PlannedItem[] {
  const items: PlannedItem[] = [];

  const setting = (key: string, value: string) =>
    items.push({ type: 'site_setting', identity: key, data: { key, value: t(value) } });
  setting('display_name', owner.displayName);
  setting('copyright_name', owner.displayName);
  setting('copyright_year', owner.copyrightYear);
  setting('tagline', owner.heroHeadline);
  setting('hero_intro', owner.heroIntro);
  setting('about_story', owner.aboutStory);
  items.push({
    type: 'site_setting',
    identity: 'hero_titles',
    data: { key: 'hero_titles', values: owner.heroTitles.map((title) => t(title)) },
  });

  for (const [kind, label, value] of [
    ['github', 'GitHub', owner.github],
    ['linkedin', 'LinkedIn', owner.linkedin],
    ['email', 'Email', owner.email],
  ] as const) {
    items.push({ type: 'contact_link', identity: kind, data: { kind, label: t(label), value } });
  }

  const techs = new Map(parseSqlRows(sql, 'technologies').map((r) => [Number(r[0]), str(r[1])]));
  for (const name of SKILL_CATEGORIES) {
    items.push({ type: 'skill_category', identity: name, data: { name: t(name) } });
  }
  for (const name of [...techs.values()].sort((a, b) => a.localeCompare(b))) {
    // `categoryId` is filled in by the script once the category exists.
    items.push({
      type: 'skill',
      identity: name,
      data: { name, icon: slug(name), categoryId: CATEGORY_OF[name] ?? 'Tools & Platforms' },
    });
  }

  const techsOfProject = new Map<number, string[]>();
  for (const [projectId, techId] of parseSqlRows(sql, 'project_technologies')) {
    const name = techs.get(Number(techId));
    if (name)
      techsOfProject.set(Number(projectId), [
        ...(techsOfProject.get(Number(projectId)) ?? []),
        name,
      ]);
  }
  const images = new Map<number, string[]>();
  for (const [, projectId, url] of parseSqlRows(sql, 'project_images')) {
    if (typeof url === 'string' && url.startsWith('http')) {
      images.set(Number(projectId), [...(images.get(Number(projectId)) ?? []), url]);
    }
  }
  for (const [id, name, description, cover] of parseSqlRows(sql, 'projects')) {
    const title = str(name);
    const about = str(description);
    const urls = [...(images.get(Number(id)) ?? [])];
    if (typeof cover === 'string' && cover.startsWith('http') && !urls.includes(cover))
      urls.unshift(cover);
    items.push({
      type: 'project',
      identity: title,
      imageUrls: urls,
      data: {
        title: t(title),
        shortDescription: t(firstSentence(about)),
        description: t(about),
        status: 'completed', // the old site called every project "System Active / Production"
        categories: suggestCategories(`${title} ${about}`),
        technologies: (techsOfProject.get(Number(id)) ?? []).map((n) => ({
          name: n,
          icon: slug(n),
        })),
        features: [],
        role: t(''),
        challenges: t(''),
        githubUrl: PLACEHOLDER_GITHUB, // PLACEHOLDER: replace with the real repository
        liveDemoUrl: PLACEHOLDER_DEMO, // PLACEHOLDER: replace with the real demo
        featured: false,
        screenshotIds: [],
      },
    });
  }

  const bullets = new Map<number, string[]>();
  for (const [, experienceId, text] of parseSqlRows(sql, 'experience_bullets')) {
    bullets.set(Number(experienceId), [...(bullets.get(Number(experienceId)) ?? []), str(text)]);
  }
  for (const [id, role, company, period, kind] of parseSqlRows(sql, 'experience')) {
    const dates = parsePeriod(str(period));
    if (!dates) continue;
    const type = { internship: 'internship', academic: 'academic' }[str(kind).toLowerCase()];
    items.push({
      type: 'experience',
      identity: `${str(company)}|${str(role)}`,
      data: {
        ...(type ? { type } : {}),
        organization: t(str(company)),
        role: t(str(role)),
        ...dates,
        responsibilities: t((bullets.get(Number(id)) ?? []).join('\n')),
        achievements: t(''),
        description: t(''),
      },
    });
  }
  return items;
}
