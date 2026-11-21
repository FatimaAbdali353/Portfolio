import { z } from 'zod';

export const CONTENT_TYPES = [
  'project',
  'certificate',
  'skill_category',
  'skill',
  'education',
  'experience',
  'about_card',
  'contact_link',
  'site_setting',
] as const;
/** The technology logos the website can draw. A project or skill picks one by this key; anything else gets a neutral code icon. */
export const TECH_ICON_KEYS = [
  'csharp',
  'dotnet',
  'aspnet',
  'efcore',
  'java',
  'javascript',
  'typescript',
  'react',
  'php',
  'python',
  'swift',
  'angular',
  'bootstrap',
  'docker',
  'firebase',
  'mysql',
  'postgresql',
  'sqlserver',
  'odoo',
  'openai',
  'scss',
  'xml',
  'github',
  'unity',
  'html',
  'css',
  'aws',
  'oracle',
  'amazons3',
  'sql',
  'plsql',
  'winforms',
  'ajax',
  'signalr',
  'tailwindcss',
  'vite',
  'visualstudio',
  'restapi',
  'file',
] as const;

export const contentTypeSchema = z.enum(CONTENT_TYPES);
export type ContentType = z.infer<typeof contentTypeSchema>;

/** Every translatable field holds both languages. An empty string means "not translated yet". */
export const localizedSchema = z.object({ en: z.string(), ar: z.string() }).strict();
export type Localized = z.infer<typeof localizedSchema>;

const httpUrl = z.url().refine((value) => /^https?:\/\//i.test(value), 'Must be an http(s) URL');
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const isoMonth = z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM');

const projectSchema = z
  .object({
    title: localizedSchema,
    /** What kind of project it is, e.g. "Personal project" or "Industrial training project". Shown under the title. */
    kind: localizedSchema.optional(),
    shortDescription: localizedSchema,
    description: localizedSchema,
    status: z.enum(['completed', 'in_progress', 'planned']),
    /** Month the project was done (YYYY-MM). Used to sort newest/oldest; projects without one sort last. */
    date: isoMonth.optional(),
    categories: z.array(z.string().min(1)),
    technologies: z.array(
      z.object({ name: z.string().min(1), icon: z.string().optional() }).strict(),
    ),
    features: z.array(localizedSchema),
    role: localizedSchema,
    challenges: localizedSchema,
    // Required before publishing (spec 10.3).
    githubUrl: httpUrl,
    /** No longer used (the Live Demo button was removed). Old projects may still carry it, so it is accepted and never shown. */
    liveDemoUrl: z.unknown().optional(),
    featured: z.boolean(),
    screenshotIds: z.array(z.uuid()),
  })
  .strict();

const certificateSchema = z
  .object({
    title: localizedSchema,
    issuer: localizedSchema,
    issueDate: isoDate,
    credentialId: z.string().optional(),
    verificationUrl: httpUrl.optional(),
    uploadId: z.uuid().optional(),
  })
  .strict();

const skillCategorySchema = z.object({ name: localizedSchema }).strict();
const skillSchema = z
  .object({ name: z.string().min(1), icon: z.string().min(1), categoryId: z.uuid() })
  .strict();

const educationSchema = z
  .object({
    institution: localizedSchema,
    qualification: localizedSchema,
    startDate: isoDate,
    endDate: isoDate.optional(),
    achievements: localizedSchema,
    activities: localizedSchema,
    description: localizedSchema,
  })
  .strict();

export const EXPERIENCE_TYPES = [
  'employment',
  'internship',
  'volunteering',
  'freelance',
  'academic',
  'practical',
] as const;

const experienceSchema = z
  .object({
    type: z.enum(EXPERIENCE_TYPES).optional(),
    organization: localizedSchema,
    role: localizedSchema,
    startDate: isoDate,
    endDate: isoDate.optional(),
    responsibilities: localizedSchema,
    achievements: localizedSchema,
    description: localizedSchema,
  })
  .strict();

const aboutCardSchema = z
  .object({
    kind: z.enum(['technologies', 'interests', 'goals', 'fun_facts']),
    title: localizedSchema,
    body: localizedSchema,
  })
  .strict();

const contactLinkSchema = z
  .object({
    kind: z.enum(['github', 'linkedin', 'email', 'phone']),
    label: localizedSchema,
    value: z.string().min(1),
  })
  .strict()
  .superRefine((link, ctx) => {
    const ok =
      link.kind === 'email'
        ? z.email().safeParse(link.value).success
        : link.kind === 'phone'
          ? /^\+?[0-9 ()-]{6,20}$/.test(link.value)
          : httpUrl.safeParse(link.value).success;
    if (!ok)
      ctx.addIssue({ code: 'custom', path: ['value'], message: `Invalid ${link.kind} value` });
  });

export const SITE_SETTING_KEYS = [
  'display_name',
  'tagline',
  'copyright_name',
  'copyright_year',
  'browser_title',
  'hero_intro',
  'about_story',
  'hero_titles',
  'maintenance',
  'cv',
] as const;

const siteSettingSchema = z
  .object({
    key: z.enum(SITE_SETTING_KEYS),
    /** The text, for every setting except `hero_titles`. */
    value: localizedSchema.optional(),
    /** The rotating job titles, for `hero_titles` only. */
    values: z.array(localizedSchema).optional(),
    /** For `maintenance` only: true shows the maintenance page to visitors instead of the website. `value` is then the message. */
    enabled: z.boolean().optional(),
    /** For `cv` only: the uploaded PDF visitors download. */
    uploadId: z.uuid().optional(),
  })
  .strict()
  .superRefine((setting, ctx) => {
    if (setting.key === 'hero_titles') {
      if (!setting.values?.length)
        ctx.addIssue({ code: 'custom', path: ['values'], message: 'Add at least one title' });
    } else if (setting.key === 'cv') {
      if (!setting.uploadId)
        ctx.addIssue({ code: 'custom', path: ['uploadId'], message: 'Upload your CV first' });
    } else if (setting.key === 'maintenance') {
      if (typeof setting.enabled !== 'boolean')
        ctx.addIssue({ code: 'custom', path: ['enabled'], message: 'Choose on or off' });
    } else if (!setting.value) {
      ctx.addIssue({ code: 'custom', path: ['value'], message: 'A value is required' });
    }
  });

/** Rules a draft must satisfy to be PUBLISHED. */
export const publishSchemas = {
  project: projectSchema,
  certificate: certificateSchema,
  skill_category: skillCategorySchema,
  skill: skillSchema,
  education: educationSchema,
  experience: experienceSchema,
  about_card: aboutCardSchema,
  contact_link: contactLinkSchema,
  site_setting: siteSettingSchema,
} as const satisfies Record<ContentType, z.ZodType>;

/**
 * Drafts are work in progress: any value is allowed for a known field (e.g. a half-typed URL),
 * but unknown fields are rejected. Strict rules apply only at publish time via publishSchemas.
 */
export function draftShape(type: ContentType): z.ZodType {
  const keys = Object.keys(publishSchemas[type].shape);
  return z.object(Object.fromEntries(keys.map((key) => [key, z.unknown().optional()]))).strict();
}

export interface ContentEntry {
  id: string;
  type: ContentType;
  draft: Record<string, unknown> | null;
  published: Record<string, unknown> | null;
  sortOrder: number;
  publishedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EntryState = 'draft' | 'published' | 'modified';
export function entryState(entry: Pick<ContentEntry, 'draft' | 'published'>): EntryState {
  if (entry.published === null) return 'draft';
  return entry.draft === null ? 'published' : 'modified';
}

export const CHANGE_ACTIONS = [
  'create',
  'update',
  'publish',
  'trash',
  'untrash',
  'restore',
] as const;
export const CHANGE_SOURCES = ['dashboard', 'mcp', 'restore', 'system'] as const;
export interface ContentVersion {
  id: string;
  entryId: string;
  version: number;
  action: (typeof CHANGE_ACTIONS)[number];
  source: (typeof CHANGE_SOURCES)[number];
  data: Record<string, unknown> | null;
  note: string | null;
  createdAt: string;
}

/** The validated shape of one content item's data, per type. */
export type ContentData = { [K in ContentType]: z.infer<(typeof publishSchemas)[K]> };
