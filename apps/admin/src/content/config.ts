import type { ContentType, Localized } from '@portfolio/types';
import type { SITE_SETTING_KEYS } from '@portfolio/types';
import { TECH_ICON_KEYS } from '@portfolio/types';

export type Data = Record<string, unknown>;

export interface Option {
  value: string;
  label: string;
}

/** One input on an edit form. The form is built from these, so adding a field is one line. */
export type Field =
  | { kind: 'text'; name: string; label: string; help?: string; placeholder?: string }
  | { kind: 'url'; name: string; label: string; help?: string }
  | { kind: 'date'; name: string; label: string; help?: string }
  | { kind: 'month'; name: string; label: string; help?: string }
  | { kind: 'select'; name: string; label: string; options: readonly Option[]; help?: string }
  | { kind: 'checkbox'; name: string; label: string; help?: string }
  | { kind: 'tags'; name: string; label: string; help?: string }
  | { kind: 'technologies'; name: string; label: string; help?: string }
  | { kind: 'localized'; name: string; label: string; rows?: number; help?: string }
  | { kind: 'localizedList'; name: string; label: string; help?: string }
  | { kind: 'reference'; name: string; label: string; refType: ContentType; help?: string };

export interface TypeInfo {
  /** The address part: /content/<slug> */
  slug: string;
  singular: string;
  plural: string;
  /** True when the website shows these in the owner's own order (so the list offers move up / down). */
  orderable?: boolean;
  /** What a new item starts with. */
  blank: () => Data;
  fields: (data: Data) => Field[];
}

const L = (): Localized => ({ en: '', ar: '' });
const options = (values: readonly string[]): Option[] =>
  values.map((value) => ({
    value,
    label: value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
  }));

const EXPERIENCE_TYPE_OPTIONS: Option[] = [
  { value: '', label: 'Not set' },
  { value: 'employment', label: 'Employment' },
  { value: 'internship', label: 'Internship' },
  { value: 'volunteering', label: 'Volunteering' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'academic', label: 'Academic' },
  { value: 'practical', label: 'Practical experience' },
];

export const SETTING_INFO: Record<
  (typeof SITE_SETTING_KEYS)[number],
  {
    label: string;
    help: string;
    kind: 'localized' | 'localizedList' | 'maintenance' | 'file';
    rows?: number;
  }
> = {
  display_name: {
    label: 'Display name',
    help: 'Your name as shown on Home and in the browser tab.',
    kind: 'localized',
  },
  tagline: { label: 'Tagline', help: 'One short line about what you do.', kind: 'localized' },
  copyright_name: { label: 'Copyright name', help: 'The name in the footer.', kind: 'localized' },
  copyright_year: { label: 'Copyright year', help: 'For example 2026.', kind: 'localized' },
  browser_title: {
    label: 'Browser title',
    help: 'Optional. The text in the browser tab.',
    kind: 'localized',
  },
  hero_intro: {
    label: 'Home intro',
    help: 'The short paragraph under your name on Home.',
    kind: 'localized',
    rows: 3,
  },
  about_story: {
    label: 'About story',
    help: 'Your story on the About page. Leave a blank line between paragraphs.',
    kind: 'localized',
    rows: 8,
  },
  maintenance: {
    label: 'Maintenance mode',
    help: 'Turn it on to show a "we will be back soon" page to visitors instead of the website.',
    kind: 'maintenance',
  },
  cv: {
    label: 'CV',
    help: 'The PDF visitors download from the About and Contact pages.',
    kind: 'file',
  },
  hero_titles: {
    label: 'Rotating job titles',
    help: 'The titles that change on Home, one after another.',
    kind: 'localizedList',
  },
};

export const TYPES: Record<ContentType, TypeInfo> = {
  project: {
    slug: 'projects',
    orderable: true,
    singular: 'project',
    plural: 'Projects',
    blank: () => ({
      title: L(),
      kind: L(),
      shortDescription: L(),
      description: L(),
      status: 'completed',
      categories: [],
      technologies: [],
      features: [],
      role: L(),
      challenges: L(),
      githubUrl: '',
      featured: false,
    }),
    fields: () => [
      {
        kind: 'localized',
        name: 'title',
        label: 'Title',
        help: 'Product names can stay the same in both languages.',
      },
      {
        kind: 'localized',
        name: 'kind',
        label: 'Kind of project',
        help: 'For example "Personal project". Shown under the title. Optional.',
      },
      {
        kind: 'localized',
        name: 'shortDescription',
        label: 'Short description',
        rows: 3,
        help: 'Shown on the card (about two or three lines).',
      },
      { kind: 'localized', name: 'description', label: 'Full description', rows: 6 },
      {
        kind: 'select',
        name: 'status',
        label: 'Status',
        options: [
          { value: 'completed', label: 'Completed' },
          { value: 'in_progress', label: 'In progress' },
          { value: 'planned', label: 'Planned' },
        ],
      },
      {
        kind: 'month',
        name: 'date',
        label: 'Month of the project',
        help: 'Used for sorting newest and oldest. Optional.',
      },
      {
        kind: 'tags',
        name: 'categories',
        label: 'Categories',
        help: 'Separate with commas, for example: Web, Mobile.',
      },
      { kind: 'technologies', name: 'technologies', label: 'Technologies' },
      {
        kind: 'localizedList',
        name: 'features',
        label: 'Features',
        help: 'One feature per row. Optional.',
      },
      { kind: 'localized', name: 'role', label: 'My role', rows: 3, help: 'Optional.' },
      {
        kind: 'localized',
        name: 'challenges',
        label: 'Challenges and solutions',
        rows: 4,
        help: 'Optional.',
      },
      { kind: 'url', name: 'githubUrl', label: 'GitHub link', help: 'Required to publish.' },
      {
        kind: 'checkbox',
        name: 'featured',
        label: 'Featured',
        help: 'Featured projects come first.',
      },
    ],
  },
  experience: {
    slug: 'experience',
    singular: 'experience',
    plural: 'Experience',
    blank: () => ({
      organization: L(),
      role: L(),
      startDate: '',
      responsibilities: L(),
      achievements: L(),
      description: L(),
    }),
    fields: () => [
      { kind: 'localized', name: 'role', label: 'Role' },
      { kind: 'localized', name: 'organization', label: 'Organization' },
      { kind: 'select', name: 'type', label: 'Type', options: EXPERIENCE_TYPE_OPTIONS },
      { kind: 'date', name: 'startDate', label: 'Start date' },
      {
        kind: 'date',
        name: 'endDate',
        label: 'End date',
        help: 'Leave empty if it is still going.',
      },
      {
        kind: 'localized',
        name: 'responsibilities',
        label: 'Responsibilities',
        rows: 5,
        help: 'One bullet per line.',
      },
      {
        kind: 'localized',
        name: 'achievements',
        label: 'Achievements',
        rows: 4,
        help: 'One bullet per line. Optional.',
      },
      { kind: 'localized', name: 'description', label: 'Description', rows: 3, help: 'Optional.' },
    ],
  },
  education: {
    slug: 'education',
    singular: 'education entry',
    plural: 'Education',
    blank: () => ({
      institution: L(),
      qualification: L(),
      startDate: '',
      achievements: L(),
      activities: L(),
      description: L(),
    }),
    fields: () => [
      { kind: 'localized', name: 'qualification', label: 'Qualification' },
      { kind: 'localized', name: 'institution', label: 'Institution' },
      { kind: 'date', name: 'startDate', label: 'Start date' },
      {
        kind: 'date',
        name: 'endDate',
        label: 'End date',
        help: 'Leave empty if it is still going.',
      },
      {
        kind: 'localized',
        name: 'achievements',
        label: 'Achievements',
        rows: 4,
        help: 'One bullet per line, for example the GPA. Optional.',
      },
      {
        kind: 'localized',
        name: 'activities',
        label: 'Activities',
        rows: 3,
        help: 'One bullet per line. Optional.',
      },
      { kind: 'localized', name: 'description', label: 'Description', rows: 3, help: 'Optional.' },
    ],
  },
  certificate: {
    slug: 'certificates',
    singular: 'certificate',
    plural: 'Certificates',
    blank: () => ({ title: L(), issuer: L(), issueDate: '' }),
    fields: () => [
      { kind: 'localized', name: 'title', label: 'Title' },
      { kind: 'localized', name: 'issuer', label: 'Issued by' },
      { kind: 'date', name: 'issueDate', label: 'Issue date' },
      { kind: 'text', name: 'credentialId', label: 'Credential ID', help: 'Optional.' },
      {
        kind: 'url',
        name: 'verificationUrl',
        label: 'Verification link',
        help: 'Optional. The "Verify certificate" button appears only when this is filled.',
      },
    ],
  },
  skill_category: {
    slug: 'skill-categories',
    orderable: true,
    singular: 'skill category',
    plural: 'Skill categories',
    blank: () => ({ name: L() }),
    fields: () => [{ kind: 'localized', name: 'name', label: 'Name' }],
  },
  skill: {
    slug: 'skills',
    orderable: true,
    singular: 'skill',
    plural: 'Skills',
    blank: () => ({ name: '', icon: '', categoryId: '' }),
    fields: () => [
      { kind: 'text', name: 'name', label: 'Name', help: 'Technology names are not translated.' },
      {
        kind: 'select',
        name: 'icon',
        label: 'Logo',
        options: [{ value: '', label: 'Choose a logo' }, ...options(TECH_ICON_KEYS)],
      },
      { kind: 'reference', name: 'categoryId', label: 'Category', refType: 'skill_category' },
    ],
  },
  about_card: {
    slug: 'about-cards',
    singular: 'About card',
    plural: 'About cards',
    blank: () => ({ kind: 'technologies', title: L(), body: L() }),
    fields: () => [
      {
        kind: 'select',
        name: 'kind',
        label: 'Kind',
        options: [
          { value: 'technologies', label: 'Technologies' },
          { value: 'interests', label: 'Interests' },
          { value: 'goals', label: 'Goals' },
          { value: 'fun_facts', label: 'Fun facts' },
        ],
      },
      { kind: 'localized', name: 'title', label: 'Title' },
      { kind: 'localized', name: 'body', label: 'Text', rows: 4 },
    ],
  },
  contact_link: {
    slug: 'contact-links',
    singular: 'contact link',
    plural: 'Contact links',
    blank: () => ({ kind: 'email', label: L(), value: '' }),
    fields: (data) => [
      {
        kind: 'select',
        name: 'kind',
        label: 'Kind',
        options: [
          { value: 'email', label: 'Email' },
          { value: 'linkedin', label: 'LinkedIn' },
          { value: 'github', label: 'GitHub' },
          { value: 'phone', label: 'Phone' },
        ],
      },
      { kind: 'localized', name: 'label', label: 'Label' },
      {
        kind: 'text',
        name: 'value',
        label: 'Value',
        help:
          data['kind'] === 'email'
            ? 'An email address.'
            : data['kind'] === 'phone'
              ? 'A phone number, for example +973 1234 5678.'
              : 'A full link starting with https://',
      },
    ],
  },
  site_setting: {
    slug: 'settings',
    singular: 'setting',
    plural: 'Settings',
    blank: () => ({}),
    fields: (data) => {
      const key = typeof data['key'] === 'string' ? data['key'] : '';
      const info = (
        SETTING_INFO as Record<string, (typeof SETTING_INFO)[keyof typeof SETTING_INFO] | undefined>
      )[key];
      if (!info || info.kind === 'file') return [];
      if (info.kind === 'maintenance')
        return [
          {
            kind: 'checkbox',
            name: 'enabled',
            label: 'Show the maintenance page instead of the website',
            help: 'While this is on, visitors cannot see your pages. This dashboard keeps working.',
          },
          {
            kind: 'localized',
            name: 'value',
            label: 'Message for visitors',
            rows: 3,
            help: 'Optional. If left empty, visitors see a friendly default message.',
          },
        ];
      return info.kind === 'localizedList'
        ? [{ kind: 'localizedList', name: 'values', label: info.label, help: info.help }]
        : [
            {
              kind: 'localized',
              name: 'value',
              label: info.label,
              ...(info.rows ? { rows: info.rows } : {}),
              help: info.help,
            },
          ];
    },
  },
};

/** The content types that have their own pages in the side menu (settings has its own page). */
export const MENU_TYPES: readonly ContentType[] = [
  'project',
  'experience',
  'education',
  'certificate',
  'skill',
  'skill_category',
  'about_card',
  'contact_link',
];

export function typeFromSlug(slug: string | undefined): ContentType | undefined {
  return (Object.keys(TYPES) as ContentType[]).find(
    (type) => TYPES[type].slug === slug && type !== 'site_setting',
  );
}
