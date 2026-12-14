// The explicit list of content modules the CMS screens can manage.
// The browser never names a table: it sends a module key, and the server looks the
// table up here. A key that is not in this list is refused.

/** 'lines' = one item per line, saved as a list (for example procedure steps). */
/** 'image' and 'document' are file fields: an uploaded file replaces the stored path. */
export type FieldType = 'text' | 'textarea' | 'select' | 'category' | 'datetime' | 'checkbox' | 'number' | 'lines' | 'image' | 'document';

export type FieldDef = {
  /** for 'category' fields: the table the choices come from (defaults to the module's category table) */
  relation?: { table: string; label: string };
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** empty value is stored as NULL (only for optional text columns that allow NULL) */
  nullable?: boolean;
  max?: number;
  min?: number;
  rows?: number;
  options?: { value: string; label: string }[];
  help?: string;
  placeholder?: string;
  /** span both columns of the form grid */
  wide?: boolean;
};

export type KeyedSection = { key: string; label: string; hint: string };

/** Modules that hold one record per fixed section key (not a free list). */
export type KeyedConfig = {
  flow: 'simple' | 'review';
  titleColumn: string;
  sections: KeyedSection[];
  reorder: boolean;
  toggle: boolean;
};

export type ListConfig = {
  /** only rows where this column equals this value are listed (for example one kind of SK content) */
  filter?: { column: string; value: string };
  /** catalog lists are ordered by this column; null means by name only */
  orderColumn?: string | null;
  /** catalog lists (categories) have no status: they are shown by name and order */
  catalog?: boolean;
  titleColumn: string;
  hasSlug: boolean;
  hasCategory: boolean;
  hasOwner: boolean;
  hasReview: boolean;
  hasCreatedAt: boolean;
  badge?: { column: string; labels: Record<string, string> };
};

/** Columns that the generic list may select. Older modules keep the full default set. */
export const LEGACY_LIST: ListConfig = { titleColumn: 'title', hasSlug: true, hasCategory: true, hasOwner: true, hasReview: true, hasCreatedAt: true };

export function listConfigOf(def: CmsModuleDef): ListConfig {
  return def.list ?? LEGACY_LIST;
}

export type CmsModuleDef = {
  /** screens that are not a plain list: a single record, the contact inquiries, user accounts, or the activity log */
  special?: 'singleton' | 'inquiries' | 'users' | 'activity' | 'approvals' | 'published';
  /** for account lists: only show accounts with this status */
  presetStatus?: string;
  /** category ordering column; null when the category table has no display order */
  categoryOrderColumn?: string | null;
  flow?: 'review' | 'simple';
  list?: ListConfig;
  keyed?: KeyedConfig;
  key: string;
  table: string;
  title: string;
  singular: string;
  description: string;
  /** sidebar labels (as written in dashboard-config) that open this module */
  sidebarLabels: string[];
  categoryTable: string | null;
  fields: FieldDef[];
  publicHref: (slug: string) => string;
  revalidate: { paths: string[]; pages: string[] };
  crossCheck?: (data: Record<string, unknown>) => Record<string, string>;
};

const body = (label: string, max: number, required = true): FieldDef => ({
  name: 'body',
  label,
  type: 'textarea',
  required,
  max,
  rows: 10,
  wide: true,
});

const publishAt: FieldDef = {
  name: 'publish_at',
  label: 'Publish date and time',
  type: 'datetime',
  help: 'Optional. Leave empty to publish as soon as it is approved. A future date schedules it. Philippine time.',
};

export const cmsModules: Record<string, CmsModuleDef> = {
  announcements: {
    key: 'announcements',
    table: 'announcements',
    title: 'Announcements',
    singular: 'announcement',
    description: 'Official announcements and advisories from the Barangay.',
    sidebarLabels: ['Announcements'],
    categoryTable: 'announcement_categories',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'excerpt', label: 'Short summary', type: 'textarea', max: 500, rows: 3, wide: true, help: 'Shown in lists. Up to 500 characters.' },
      body('Announcement text', 20000),
      { name: 'category_id', label: 'Category', type: 'category' },
      publishAt,
      { name: 'is_pinned', label: 'Pin to the top of the list', type: 'checkbox' },
      { name: 'is_featured', label: 'Feature this announcement', type: 'checkbox' },
    ],
    publicHref: (slug) => `/news/${slug}`,
    revalidate: { paths: ['/', '/news'], pages: ['/news/[slug]'] },
  },
  news: {
    key: 'news',
    table: 'news',
    title: 'News & Updates',
    singular: 'news article',
    description: 'Published news and community updates.',
    sidebarLabels: ['News & Updates'],
    categoryTable: 'news_categories',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'excerpt', label: 'Short summary', type: 'textarea', max: 500, rows: 3, wide: true, help: 'Shown in lists. Up to 500 characters.' },
      body('Article text', 50000),
      { name: 'category_id', label: 'Category', type: 'category' },
      publishAt,
      { name: 'is_featured', label: 'Feature this article', type: 'checkbox' },
    ],
    publicHref: (slug) => `/news/${slug}?type=news`,
    revalidate: { paths: ['/', '/news'], pages: ['/news/[slug]'] },
  },
  events: {
    key: 'events',
    table: 'events',
    title: 'Events',
    singular: 'event',
    description: 'Community events and activities shown on the public Events page.',
    sidebarLabels: ['Events'],
    categoryTable: 'event_categories',
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'summary', label: 'Short summary', type: 'textarea', max: 500, rows: 3, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 10000, rows: 8, wide: true },
      { name: 'category_id', label: 'Category', type: 'category' },
      {
        name: 'kind',
        label: 'Type',
        type: 'select',
        required: true,
        options: [
          { value: 'event', label: 'Event' },
          { value: 'tournament', label: 'Tournament' },
        ],
      },
      { name: 'starts_at', label: 'Starts', type: 'datetime', required: true, help: 'Philippine time.' },
      { name: 'ends_at', label: 'Ends', type: 'datetime', help: 'Optional. Must not be before the start.' },
      { name: 'location', label: 'Venue', type: 'text', nullable: true, max: 200 },
      { name: 'sport', label: 'Sport', type: 'text', nullable: true, max: 100, help: 'For tournaments.' },
      { name: 'age_eligibility', label: 'Age eligibility', type: 'text', nullable: true, max: 200 },
      { name: 'status_label', label: 'Status label', type: 'text', nullable: true, max: 60, help: 'Short tag shown on the card, for example Open for registration.' },
      { name: 'registration_info', label: 'Registration information', type: 'textarea', nullable: true, max: 2000, rows: 4, wide: true },
    ],
    publicHref: (slug) => `/events/${slug}`,
    revalidate: { paths: ['/', '/events'], pages: ['/events/[slug]'] },
    crossCheck: (data): Record<string, string> => {
      const s = data.starts_at;
      const e = data.ends_at;
      if (typeof s === 'string' && typeof e === 'string' && Date.parse(e) < Date.parse(s)) {
        return { ends_at: 'The end must not be before the start.' };
      }
      return {};
    },
  },
};

const homepageSections: KeyedSection[] = [
  { key: 'hero', label: 'Hero banner', hint: 'Main heading, description and banner photo at the top of the homepage.' },
  { key: 'welcome', label: 'Welcome message', hint: 'Short welcome text under the hero.' },
  { key: 'introduction', label: 'Barangay introduction', hint: 'Introductory paragraph for the homepage.' },
  { key: 'quick_access', label: 'Quick access links', hint: 'Links to the main sections.' },
  { key: 'announcements', label: 'Announcements list', hint: 'Heading for the featured announcements.' },
  { key: 'news', label: 'News list', hint: 'Heading for the featured news.' },
  { key: 'events', label: 'Events list', hint: 'Heading for the upcoming events.' },
  { key: 'tournaments', label: 'Tournaments list', hint: 'Heading for the featured tournaments.' },
  { key: 'projects', label: 'Projects list', hint: 'Heading for the featured projects.' },
  { key: 'programs', label: 'Programs list', hint: 'Heading for the community programs.' },
  { key: 'statistics', label: 'Quick facts', hint: 'Heading for the published statistics.' },
  { key: 'gallery', label: 'Photo highlights', hint: 'Heading for the photo highlights.' },
  { key: 'emergency', label: 'Emergency information', hint: 'Heading for the emergency information.' },
];

const barangayInfoSections: KeyedSection[] = [
  { key: 'overview', label: 'Barangay Overview', hint: 'General description of the barangay.' },
  { key: 'history', label: 'Barangay History', hint: 'The history of the barangay.' },
  { key: 'mission', label: 'Mission', hint: 'The official mission statement.' },
  { key: 'vision', label: 'Vision', hint: 'The official vision statement.' },
  { key: 'values', label: 'Core Values', hint: 'One value per line, or separated by semicolons.' },
  { key: 'location', label: 'Geographic Location', hint: 'Location description and map image.' },
];

const keyedSectionField = (sections: KeyedSection[]): FieldDef => ({
  name: 'section_key',
  label: 'Section',
  type: 'select',
  required: true,
  options: sections.map((x) => ({ value: x.key, label: x.label })),
});

const SK_POSITIONS = ['SK Chairperson', 'SK Councilor'];
const BARANGAY_POSITIONS = ['Barangay Captain', 'Barangay Councilor', 'Barangay Secretary', 'Barangay Treasurer'];
const ALL_POSITIONS = [...BARANGAY_POSITIONS, ...SK_POSITIONS];
const isoDate = /^\d{4}-\d{2}-\d{2}$/;

function plainOrder(): FieldDef {
  return { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999, help: 'Lower numbers are shown first.' };
}

function categoryModule(key: string, table: string, title: string, sidebar: string, publicPath: string, withOrder = true): CmsModuleDef {
  return {
    key,
    table,
    title,
    singular: 'category',
    description: `${title}: the categories that content can be filed under.`,
    sidebarLabels: [sidebar],
    categoryTable: null,
    flow: 'review',
    list: { catalog: true, orderColumn: withOrder ? 'display_order' : null, titleColumn: 'name', hasSlug: true, hasCategory: false, hasOwner: false, hasReview: false, hasCreatedAt: false },
    fields: withOrder
      ? [
          { name: 'name', label: 'Category name', type: 'text', required: true, max: 120 },
          { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
        ]
      : [{ name: 'name', label: 'Category name', type: 'text', required: true, max: 120 }],
    publicHref: () => publicPath,
    revalidate: { paths: [publicPath], pages: [] },
  };
}

const SK_PUBLIC = '/sk';

function skKindModule(key: string, kind: string, title: string, sidebar: string, description: string): CmsModuleDef {
  return {
    key,
    table: 'sk_content',
    title,
    singular: kind === 'event' ? 'SK event' : kind === 'project' ? 'SK project' : kind === 'photo' ? 'SK photo' : 'SK announcement',
    description,
    sidebarLabels: [sidebar],
    categoryTable: null,
    flow: 'review',
    list: { filter: { column: 'kind', value: kind }, titleColumn: 'title', hasSlug: true, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: true },
    fields: [
      { name: 'kind', label: 'Type', type: 'select', required: true, options: [{ value: kind, label: title }] },
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'summary', label: 'Short summary', type: 'textarea', max: 500, rows: 2, wide: true },
      { name: 'body', label: 'Full text', type: 'textarea', max: 20000, rows: 8, wide: true },
      { name: 'location', label: 'Location', type: 'text', nullable: true, max: 200 },
      { name: 'event_at', label: 'Date and time (Philippine time)', type: 'datetime' },
      { name: 'ends_at', label: 'End date and time (optional)', type: 'datetime' },
      { name: 'status_label', label: 'Status label (optional)', type: 'text', nullable: true, max: 60 },
      { name: 'progress_percent', label: 'Progress (optional, 0 to 100)', type: 'number', nullable: true, min: 0, max: 100 },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8.' },
      { name: 'featured', label: 'Feature on the SK page', type: 'checkbox' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: (slug) => `/sk/${slug}`,
    revalidate: { paths: [SK_PUBLIC, '/'], pages: ['/sk/[slug]'] },
    crossCheck: (data): Record<string, string> => {
      const a = typeof data.event_at === 'string' ? Date.parse(data.event_at) : NaN;
      const b = typeof data.ends_at === 'string' ? Date.parse(data.ends_at) : NaN;
      return !Number.isNaN(a) && !Number.isNaN(b) && b < a ? { ends_at: 'The end must not be before the start.' } : {};
    },
  };
}

export const cmsSkModules: Record<string, CmsModuleDef> = {
  sk_announcements: skKindModule('sk_announcements', 'announcement', 'SK Announcements', 'SK Announcements', 'Announcements from the Sangguniang Kabataan.'),
  sk_events: skKindModule('sk_events', 'event', 'SK Events', 'SK Events', 'Youth activities and events, shown on the SK Corner and the Events calendar.'),
  sk_projects: skKindModule('sk_projects', 'project', 'SK Projects and Programs', 'SK Projects & Programs', 'SK projects with their status and progress.'),
  sk_gallery: skKindModule('sk_gallery', 'photo', 'SK Gallery', 'SK Gallery', 'Approved photos from SK activities.'),
  tournaments: {
    key: 'tournaments',
    table: 'tournaments',
    title: 'Tournament Management',
    singular: 'tournament',
    description: 'SK tournaments: sport, format, dates, venue, registration and age eligibility. Teams, matches and standings are added in the next step.',
    sidebarLabels: ['Tournament Management', 'Tournaments', 'Teams & Players', 'Match Scheduling', 'Match Results', 'Standings & Brackets'],
    categoryTable: 'tournament_categories',
    categoryOrderColumn: null,
    flow: 'review',
    list: {
      titleColumn: 'title', hasSlug: true, hasCategory: true, hasOwner: true, hasReview: true, hasCreatedAt: true,
      badge: { column: 'status', labels: { planned: 'Planned', registration_open: 'Registration open', ongoing: 'Ongoing', completed: 'Completed', cancelled: 'Cancelled' } },
    },
    fields: [
      { name: 'title', label: 'Tournament name', type: 'text', required: true, max: 200, wide: true },
      { name: 'sport', label: 'Sport', type: 'text', required: true, max: 60, placeholder: 'Basketball' },
      { name: 'format', label: 'Format', type: 'select', required: true, options: [
        { value: 'single_elimination', label: 'Single elimination' },
        { value: 'double_elimination', label: 'Double elimination' },
        { value: 'round_robin', label: 'Round robin' },
      ] },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'status', label: 'Status', type: 'select', required: true, options: [
        { value: 'planned', label: 'Planned' },
        { value: 'registration_open', label: 'Registration open' },
        { value: 'ongoing', label: 'Ongoing' },
        { value: 'completed', label: 'Completed' },
        { value: 'cancelled', label: 'Cancelled' },
      ] },
      { name: 'description', label: 'Description', type: 'textarea', max: 10000, rows: 5, wide: true },
      { name: 'venue', label: 'Venue', type: 'text', nullable: true, max: 200 },
      { name: 'starts_at', label: 'Starts (Philippine time)', type: 'datetime' },
      { name: 'ends_at', label: 'Ends (Philippine time)', type: 'datetime' },
      { name: 'registration_info', label: 'Registration information', type: 'textarea', nullable: true, max: 2000, rows: 3, wide: true },
      { name: 'age_eligibility', label: 'Age eligibility', type: 'text', nullable: true, max: 200 },
      { name: 'banner_path', label: 'Banner path', type: 'text', max: 200, help: 'Banner upload arrives in Phase 16.2.8.' },
    ],
    publicHref: () => '/events',
    revalidate: { paths: ['/events', '/'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const a = typeof data.starts_at === 'string' ? Date.parse(data.starts_at) : NaN;
      const b = typeof data.ends_at === 'string' ? Date.parse(data.ends_at) : NaN;
      return !Number.isNaN(a) && !Number.isNaN(b) && b < a ? { ends_at: 'The end must not be before the start.' } : {};
    },
  },
};

const PROJECT_STATUSES = [
  { value: 'planned', label: 'Planned' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'on_hold', label: 'On hold' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const cmsProjectModules: Record<string, CmsModuleDef> = {
  projects: {
    key: 'projects',
    table: 'projects',
    title: 'Projects',
    singular: 'project',
    description: 'Barangay development projects: status, progress, location, dates and funding information. Progress updates are added on the project page.',
    sidebarLabels: ['Projects', 'Projects & Programs'],
    categoryTable: null,
    flow: 'review',
    list: {
      titleColumn: 'title', hasSlug: true, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: true,
      badge: { column: 'status', labels: Object.fromEntries(PROJECT_STATUSES.map((x) => [x.value, x.label])) },
    },
    fields: [
      { name: 'title', label: 'Project name', type: 'text', required: true, max: 200, wide: true },
      { name: 'summary', label: 'Short summary', type: 'textarea', max: 500, rows: 2, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 10000, rows: 6, wide: true },
      { name: 'location', label: 'Location', type: 'text', nullable: true, max: 200 },
      { name: 'status', label: 'Status', type: 'select', required: true, options: PROJECT_STATUSES },
      { name: 'progress_percent', label: 'Progress (0 to 100)', type: 'number', required: true, min: 0, max: 100 },
      { name: 'start_date', label: 'Start date (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2026-01-10' },
      { name: 'target_completion_date', label: 'Target completion (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2026-12-30' },
      { name: 'funding_details', label: 'Funding information (public)', type: 'textarea', max: 2000, rows: 3, wide: true, help: 'Only figures that have been verified and approved for publication.' },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8.' },
      { name: 'featured', label: 'Feature this project on the homepage', type: 'checkbox' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/projects',
    revalidate: { paths: ['/', '/projects'], pages: ['/projects/[slug]'] },
    crossCheck: (data): Record<string, string> => {
      const iso = /^\d{4}-\d{2}-\d{2}$/;
      const errors: Record<string, string> = {};
      for (const k of ['start_date', 'target_completion_date'] as const) {
        const v = data[k];
        if (typeof v === 'string' && !iso.test(v)) errors[k] = 'Use the date format YYYY-MM-DD.';
      }
      if (typeof data.start_date === 'string' && typeof data.target_completion_date === 'string' && data.target_completion_date < data.start_date) {
        errors.target_completion_date = 'The target completion must not be before the start date.';
      }
      return errors;
    },
  },
  programs: {
    key: 'programs',
    table: 'programs',
    title: 'Programs',
    singular: 'program',
    description: 'Community programs (health, education, livelihood, senior citizens, PWD, youth, environment, disaster preparedness, sports and outreach).',
    sidebarLabels: ['Programs'],
    categoryTable: 'program_categories',
    flow: 'review',
    fields: [
      { name: 'title', label: 'Program name', type: 'text', required: true, max: 200, wide: true },
      { name: 'summary', label: 'Short summary', type: 'textarea', max: 500, rows: 2, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 10000, rows: 6, wide: true },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8.' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/projects',
    revalidate: { paths: ['/projects'], pages: ['/projects/programs/[slug]'] },
  },
};

export const cmsCatalogModules: Record<string, CmsModuleDef> = {
  tournament_categories: categoryModule('tournament_categories', 'tournament_categories', 'Tournament Categories', 'Tournament Categories', '/events', false),
  gallery_categories: categoryModule('gallery_categories', 'gallery_categories', 'Gallery Categories', 'Gallery Categories', '/gallery'),
  program_categories: categoryModule('program_categories', 'program_categories', 'Program Categories', 'Program Categories', '/projects'),
  event_categories: categoryModule('event_categories', 'event_categories', 'Event Categories', 'Event Categories', '/events'),
  announcement_categories: categoryModule('announcement_categories', 'announcement_categories', 'Announcement Categories', 'Announcement Categories', '/news'),
  news_categories: categoryModule('news_categories', 'news_categories', 'News Categories', 'News Categories', '/news'),
  service_categories: categoryModule('service_categories', 'service_categories', 'Service Categories', 'Service Categories', '/services'),
};

const SERVICE_STEPS: FieldDef = { name: 'procedure_steps', label: 'Procedure steps (one per line, in order)', type: 'lines', wide: true, rows: 6, help: 'Each line is one step. Up to 30 steps, 300 characters each.' };

export const cmsServiceModules: Record<string, CmsModuleDef> = {
  services: {
    key: 'services',
    table: 'services',
    title: 'Services',
    singular: 'service',
    description: 'Barangay services: requirements, procedure steps, fees, processing time and office hours. Informational only.',
    sidebarLabels: ['Services'],
    categoryTable: 'service_categories',
    flow: 'review',
    fields: [
      { name: 'title', label: 'Service name', type: 'text', required: true, max: 200, wide: true },
      { name: 'summary', label: 'Short summary', type: 'textarea', max: 500, rows: 2, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 10000, rows: 5, wide: true },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'eligibility', label: 'Eligibility', type: 'textarea', max: 2000, rows: 3, wide: true },
      SERVICE_STEPS,
      { name: 'fee_information', label: 'Fees', type: 'text', max: 300 },
      { name: 'processing_time', label: 'Processing time', type: 'text', max: 200 },
      { name: 'office_hours', label: 'Office hours', type: 'text', max: 200 },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/services',
    revalidate: { paths: ['/services'], pages: [] },
  },
};

export const cmsGenericModules: Record<string, CmsModuleDef> = {
  homepage_items: {
    key: 'homepage_items',
    table: 'homepage_items',
    title: 'Homepage Lists',
    singular: 'homepage item',
    description: 'Items shown in the homepage lists (announcements, news, events, projects, programs, quick facts, photos and emergency information).',
    sidebarLabels: ['Homepage Lists'],
    categoryTable: null,
    flow: 'simple',
    list: {
      titleColumn: 'title', hasSlug: false, hasCategory: false, hasOwner: false, hasReview: false, hasCreatedAt: true,
      badge: {
        column: 'section_key',
        labels: { announcements: 'Announcements', news: 'News', events: 'Events', tournaments: 'Tournaments', projects: 'Projects', programs: 'Programs', statistics: 'Quick facts', gallery: 'Photo highlights', emergency: 'Emergency' },
      },
    },
    fields: [
      { name: 'section_key', label: 'Homepage list', type: 'select', required: true, options: [
        { value: 'announcements', label: 'Announcements' }, { value: 'news', label: 'News' }, { value: 'events', label: 'Events' },
        { value: 'tournaments', label: 'Tournaments' }, { value: 'projects', label: 'Projects' }, { value: 'programs', label: 'Programs' },
        { value: 'statistics', label: 'Quick facts' }, { value: 'gallery', label: 'Photo highlights' }, { value: 'emergency', label: 'Emergency' },
      ] },
      { name: 'title', label: 'Title', type: 'text', required: true, max: 180, wide: true },
      { name: 'summary', label: 'Summary', type: 'textarea', max: 1000, rows: 3, wide: true },
      { name: 'category', label: 'Category label', type: 'text', nullable: true, max: 100 },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8.' },
      { name: 'destination_href', label: 'Link (optional)', type: 'text', nullable: true, max: 200, placeholder: '/news', help: 'A page on this website, starting with /.' },
      { name: 'event_date', label: 'Date (optional)', type: 'datetime', help: 'Philippine time.' },
      { name: 'venue', label: 'Venue (optional)', type: 'text', nullable: true, max: 200 },
      { name: 'status_label', label: 'Status label (optional)', type: 'text', nullable: true, max: 60 },
      { name: 'metric_value', label: 'Statistic value (optional)', type: 'text', nullable: true, max: 60, help: 'For quick facts only, for example 12,450.' },
      { name: 'metric_label', label: 'Statistic label (optional)', type: 'text', nullable: true, max: 100 },
      { name: 'progress_percent', label: 'Progress (optional, 0 to 100)', type: 'number', nullable: true, min: 0, max: 100 },
      plainOrder(),
    ],
    publicHref: () => '/',
    revalidate: { paths: ['/'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const link = data.destination_href;
      if (typeof link === 'string' && !/^\/(?!\/)[a-zA-Z0-9/#?=&_-]*$/.test(link)) {
        return { destination_href: 'Use a page address on this website that starts with /, for example /news.' };
      }
      return {};
    },
  },
  officials: {
    key: 'officials',
    table: 'officials',
    title: 'Officials',
    singular: 'official',
    description: 'Barangay and SK officials shown on the About and SK pages. Committees are assigned from the editor.',
    sidebarLabels: ['Officials', 'SK Officials'],
    categoryTable: null,
    flow: 'review',
    list: {
      titleColumn: 'full_name', hasSlug: false, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: true,
      badge: { column: 'group_name', labels: { barangay: 'Barangay', sk: 'SK' } },
    },
    fields: [
      { name: 'full_name', label: 'Full name', type: 'text', required: true, max: 150 },
      { name: 'group_name', label: 'Group', type: 'select', required: true, options: [{ value: 'barangay', label: 'Barangay' }, { value: 'sk', label: 'SK' }], help: 'Cannot be changed after the official is created.' },
      { name: 'position', label: 'Position', type: 'select', required: true, options: ALL_POSITIONS.map((p) => ({ value: p, label: p })) },
      { name: 'term_start', label: 'Term start (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2026-07-01' },
      { name: 'term_end', label: 'Term end (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2029-06-30' },
      { name: 'public_contact', label: 'Public contact (optional)', type: 'text', nullable: true, max: 120, help: 'Only the contact you approve for publication. Never a private number.' },
      { name: 'photo_path', label: 'Photo path', type: 'text', max: 200, help: 'Photo upload arrives in Phase 16.2.8.' },
      plainOrder(),
    ],
    publicHref: () => '/about/officials',
    revalidate: { paths: ['/about', '/sk'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const errors: Record<string, string> = {};
      const group = data.group_name;
      const position = typeof data.position === 'string' ? data.position : '';
      if (group === 'barangay' && !BARANGAY_POSITIONS.includes(position)) errors.position = 'Choose a barangay position for a barangay official.';
      if (group === 'sk' && !SK_POSITIONS.includes(position)) errors.position = 'Choose an SK position for an SK official.';
      for (const k of ['term_start', 'term_end'] as const) {
        const v = data[k];
        if (typeof v === 'string' && !isoDate.test(v)) errors[k] = 'Use the date format YYYY-MM-DD.';
      }
      if (typeof data.term_start === 'string' && typeof data.term_end === 'string' && data.term_end < data.term_start) {
        errors.term_end = 'The term end must not be before the term start.';
      }
      return errors;
    },
  },
  facilities: {
    key: 'facilities',
    table: 'facilities',
    title: 'Community Facilities',
    singular: 'facility',
    description: 'Community facilities shown on the About page.',
    sidebarLabels: ['Community Facilities'],
    categoryTable: null,
    flow: 'review',
    list: { titleColumn: 'name', hasSlug: false, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: false },
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, max: 120 },
      { name: 'description', label: 'Description', type: 'textarea', max: 2000, rows: 4, wide: true },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8.' },
      plainOrder(),
    ],
    publicHref: () => '/about',
    revalidate: { paths: ['/about'], pages: [] },
  },
  achievements: {
    key: 'achievements',
    table: 'achievements',
    title: 'Achievements',
    singular: 'achievement',
    description: 'Barangay achievements shown on the About page.',
    sidebarLabels: ['Achievements'],
    categoryTable: null,
    flow: 'review',
    list: { titleColumn: 'title', hasSlug: false, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: false },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 4000, rows: 4, wide: true },
      { name: 'achieved_on', label: 'Date achieved (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2026-03-15' },
      plainOrder(),
    ],
    publicHref: () => '/about',
    revalidate: { paths: ['/about'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const v = data.achieved_on;
      return typeof v === 'string' && !isoDate.test(v) ? { achieved_on: 'Use the date format YYYY-MM-DD.' } : {};
    },
  },
  population_statistics: {
    key: 'population_statistics',
    table: 'population_statistics',
    title: 'Population Statistics',
    singular: 'statistic',
    description: 'Verified population statistics. Each statistic needs a reference date and a verified source. Nothing is estimated.',
    sidebarLabels: ['Population Statistics'],
    categoryTable: null,
    flow: 'review',
    list: { titleColumn: 'metric_label', hasSlug: false, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: false },
    fields: [
      { name: 'metric_key', label: 'Key (letters, numbers and underscores)', type: 'text', required: true, max: 60, placeholder: 'total_population' },
      { name: 'metric_label', label: 'Label', type: 'text', required: true, max: 120, placeholder: 'Total Population' },
      { name: 'metric_value', label: 'Value', type: 'number', required: true, min: 0, max: 999999999 },
      { name: 'as_of_date', label: 'Reference date (YYYY-MM-DD)', type: 'text', required: true, max: 10, placeholder: '2024-12-31' },
      { name: 'source_label', label: 'Verified source', type: 'text', required: true, max: 200, placeholder: 'Census or official record reference' },
      plainOrder(),
    ],
    publicHref: () => '/about',
    revalidate: { paths: ['/about'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const errors: Record<string, string> = {};
      if (typeof data.metric_key === 'string' && !/^[a-z0-9_]{2,60}$/.test(data.metric_key)) {
        errors.metric_key = 'Use lowercase letters, numbers and underscores only.';
      }
      if (typeof data.as_of_date === 'string' && !isoDate.test(data.as_of_date)) {
        errors.as_of_date = 'Use the date format YYYY-MM-DD.';
      }
      return errors;
    },
  },
};

export const cmsKeyedModules: Record<string, CmsModuleDef> = {
  homepage_sections: {
    key: 'homepage_sections',
    table: 'homepage_sections',
    title: 'Home Page',
    singular: 'homepage section',
    description: 'Edit the text and banner of each homepage section, show or hide sections, and change their order.',
    sidebarLabels: ['Home Page'],
    categoryTable: null,
    fields: [
      keyedSectionField(homepageSections),
      { name: 'title', label: 'Heading', type: 'text', max: 180, wide: true },
      { name: 'body', label: 'Text', type: 'textarea', max: 4000, rows: 5, wide: true },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8. Leave empty for now.' },
    ],
    publicHref: () => '/',
    revalidate: { paths: ['/'], pages: [] },
    keyed: { flow: 'simple', titleColumn: 'title', sections: homepageSections, reorder: true, toggle: true },
  },
  barangay_information: {
    key: 'barangay_information',
    table: 'barangay_information',
    title: 'Barangay Information',
    singular: 'section',
    description: 'Barangay overview, history, mission, vision, core values and geographic location.',
    sidebarLabels: ['Barangay Information'],
    categoryTable: null,
    fields: [
      keyedSectionField(barangayInfoSections),
      { name: 'heading', label: 'Heading', type: 'text', required: true, max: 150, wide: true },
      { name: 'body', label: 'Text', type: 'textarea', required: true, max: 20000, rows: 10, wide: true },
      { name: 'image_path', label: 'Image path', type: 'text', max: 200, help: 'Image upload arrives in Phase 16.2.8. Leave empty for now.' },
    ],
    publicHref: () => '/about',
    revalidate: { paths: ['/about'], pages: [] },
    keyed: { flow: 'review', titleColumn: 'heading', sections: barangayInfoSections, reorder: false, toggle: false },
  },
};

export function getModule(key: unknown): CmsModuleDef | undefined {
  if (typeof key !== 'string') return undefined;
  if (Object.prototype.hasOwnProperty.call(cmsModules, key)) return cmsModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsGenericModules, key)) return cmsGenericModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsServiceModules, key)) return cmsServiceModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsProjectModules, key)) return cmsProjectModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsSkModules, key)) return cmsSkModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsCatalogModules, key)) return cmsCatalogModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsGalleryModules, key)) return cmsGalleryModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsDocumentModules, key)) return cmsDocumentModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsContactModules, key)) return cmsContactModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsAdminModules, key)) return cmsAdminModules[key];
  if (Object.prototype.hasOwnProperty.call(cmsKeyedModules, key)) return cmsKeyedModules[key];
  return undefined;
}

export function moduleForLabel(label: string): CmsModuleDef | undefined {
  return [...Object.values(cmsModules), ...Object.values(cmsGenericModules), ...Object.values(cmsServiceModules), ...Object.values(cmsProjectModules), ...Object.values(cmsSkModules), ...Object.values(cmsCatalogModules), ...Object.values(cmsGalleryModules), ...Object.values(cmsDocumentModules), ...Object.values(cmsContactModules), ...Object.values(cmsAdminModules), ...Object.values(cmsKeyedModules)].find((m) => m.sidebarLabels.includes(label));
}

/**
 * Sidebar sections that do not have a working screen yet, with the planned phase.
 * Shown honestly on the page instead of a button that does nothing.
 */
export const plannedPhases: Record<string, string> = {

  'Projects & Programs': '16.2.6',
  'Assigned Projects & Programs': '16.2.6',
  'SK Corner': '16.2.7',
  'SK Information': '16.2.7',
  'SK Officials': '16.2.7',
  'My SK Projects': '16.2.7',
  Tournaments: '16.2.7',
  'Assigned Tournaments': '16.2.7',
  'Teams & Players': '16.2.7',
  'Match Scheduling': '16.2.7',
  'Submit Results': '16.2.7',
  'Match Results': '16.2.7',
  'Standings & Brackets': '16.2.7',
  Gallery: '16.2.8',
  'Photo Management': '16.2.8',
  'Video Management': '16.2.8',
  Documents: '16.2.8',
  'Appearance / Customization': '16.2.12',
  'Navigation Menu': '16.2.12',
  'Website Settings': '16.2.12',
  'Backup & Maintenance': '16.2.15',
};


// ---------------------------------------------------------------- gallery and documents (Phase 16.2.8)
const VIDEO_HOSTS: Record<string, RegExp> = {
  youtube: /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i,
  facebook: /^https:\/\/(www\.|m\.|web\.)?(facebook\.com|fb\.watch)\//i,
};

export const cmsGalleryModules: Record<string, CmsModuleDef> = {
  gallery_albums: {
    key: 'gallery_albums',
    table: 'gallery_albums',
    title: 'Photo Albums',
    singular: 'album',
    description: 'Albums group photos from one activity or event. Each album has a cover photo.',
    sidebarLabels: ['Photo Albums'],
    categoryTable: 'gallery_categories',
    flow: 'review',
    fields: [
      { name: 'title', label: 'Album name', type: 'text', required: true, max: 200, wide: true },
      { name: 'description', label: 'Description', type: 'textarea', max: 2000, rows: 3, wide: true },
      { name: 'cover_path', label: 'Cover photo', type: 'image' },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/gallery',
    revalidate: { paths: ['/gallery'], pages: [] },
  },
  gallery_photos: {
    key: 'gallery_photos',
    table: 'gallery_photos',
    title: 'Photo Management',
    singular: 'photo',
    description: 'Photos for the public gallery. Upload a photo, describe it, and assign a category and album.',
    sidebarLabels: ['Photo Management', 'Gallery'],
    categoryTable: 'gallery_categories',
    flow: 'review',
    list: { titleColumn: 'title', hasSlug: false, hasCategory: true, hasOwner: true, hasReview: true, hasCreatedAt: true },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'image_path', label: 'Photo', type: 'image', required: true },
      { name: 'alt_text', label: 'Description for screen readers', type: 'text', max: 200, wide: true, help: 'Describe what the photo shows, in one sentence.' },
      { name: 'caption', label: 'Caption', type: 'textarea', max: 1000, rows: 2, wide: true },
      { name: 'album_id', label: 'Album', type: 'category', relation: { table: 'gallery_albums', label: 'title' } },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'taken_on', label: 'Date taken (YYYY-MM-DD)', type: 'text', nullable: true, max: 10, placeholder: '2026-11-26' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/gallery',
    revalidate: { paths: ['/gallery'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const v = data.taken_on;
      return typeof v === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(v) ? { taken_on: 'Use the date format YYYY-MM-DD.' } : {};
    },
  },
  gallery_videos: {
    key: 'gallery_videos',
    table: 'gallery_videos',
    title: 'Video Management',
    singular: 'video',
    description: 'Videos from YouTube or Facebook. Paste the link of the video. Video files cannot be uploaded here.',
    sidebarLabels: ['Video Management'],
    categoryTable: 'gallery_categories',
    flow: 'review',
    list: {
      titleColumn: 'title', hasSlug: false, hasCategory: true, hasOwner: true, hasReview: true, hasCreatedAt: true,
      badge: { column: 'platform', labels: { youtube: 'YouTube', facebook: 'Facebook' } },
    },
    fields: [
      { name: 'title', label: 'Title', type: 'text', required: true, max: 200, wide: true },
      { name: 'platform', label: 'Platform', type: 'select', required: true, options: [{ value: 'youtube', label: 'YouTube' }, { value: 'facebook', label: 'Facebook' }] },
      { name: 'video_url', label: 'Video link (https)', type: 'text', required: true, max: 2048, wide: true, placeholder: 'https://www.youtube.com/watch?v=...' },
      { name: 'description', label: 'Description', type: 'textarea', max: 2000, rows: 3, wide: true },
      { name: 'thumbnail_path', label: 'Thumbnail', type: 'image' },
      { name: 'category_id', label: 'Category', type: 'category' },
      { name: 'published_on', label: 'Date published (YYYY-MM-DD)', type: 'text', nullable: true, max: 10 },
      { name: 'featured', label: 'Feature this video', type: 'checkbox' },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/gallery',
    revalidate: { paths: ['/gallery', '/'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const errors: Record<string, string> = {};
      const url = typeof data.video_url === 'string' ? data.video_url : '';
      const platform = typeof data.platform === 'string' ? data.platform : '';
      if (url && !(VIDEO_HOSTS[platform]?.test(url))) {
        errors.video_url = platform === 'facebook'
          ? 'Use a secure facebook.com or fb.watch link for a Facebook video.'
          : 'Use a secure youtube.com or youtu.be link for a YouTube video.';
      }
      const v = data.published_on;
      if (typeof v === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) errors.published_on = 'Use the date format YYYY-MM-DD.';
      return errors;
    },
  },
};

export const cmsDocumentModules: Record<string, CmsModuleDef> = {
  service_forms: {
    key: 'service_forms',
    table: 'service_forms',
    title: 'Documents',
    singular: 'document',
    description: 'Downloadable forms and documents (PDF only, up to 10 MB). The file type is checked from its content.',
    sidebarLabels: ['Documents'],
    categoryTable: null,
    flow: 'review',
    list: { titleColumn: 'title', hasSlug: false, hasCategory: false, hasOwner: true, hasReview: true, hasCreatedAt: false },
    fields: [
      { name: 'title', label: 'Document title', type: 'text', required: true, max: 200, wide: true },
      { name: 'file_path', label: 'PDF file', type: 'document', required: true },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/services',
    revalidate: { paths: ['/services'], pages: [] },
  },
};


// ---------------------------------------------------------------- contact, FAQs and hotlines (Phase 16.2.9)
export const SINGLETON_ID = '00000000-0000-0000-0000-000000000001';

const MAP_URL = /^https:\/\/(www\.)?google\.com\/maps\//;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const cmsContactModules: Record<string, CmsModuleDef> = {
  contact_information: {
    key: 'contact_information',
    table: 'contact_information',
    title: 'Contact Information',
    singular: 'contact information',
    description: 'The official phone, email, address, office hours and Google Maps link shown on the Contact page. Publish when it is ready.',
    sidebarLabels: ['Contact Information'],
    categoryTable: null,
    flow: 'simple',
    special: 'singleton',
    fields: [
      { name: 'phone', label: 'Official phone', type: 'text', nullable: true, max: 35 },
      { name: 'email', label: 'Official email', type: 'text', nullable: true, max: 254 },
      { name: 'address', label: 'Address', type: 'textarea', nullable: true, max: 500, rows: 2, wide: true },
      { name: 'office_hours', label: 'Office hours', type: 'textarea', nullable: true, max: 500, rows: 2, wide: true },
      { name: 'map_url', label: 'Google Maps link', type: 'text', nullable: true, max: 500, wide: true, placeholder: 'https://www.google.com/maps/...', help: 'Paste the share link from Google Maps.' },
      { name: 'hall_image_path', label: 'Barangay Hall photo', type: 'image' },
    ],
    publicHref: () => '/contact',
    revalidate: { paths: ['/contact'], pages: [] },
    crossCheck: (data): Record<string, string> => {
      const errors: Record<string, string> = {};
      if (typeof data.email === 'string' && data.email !== '' && !EMAIL.test(data.email)) errors.email = 'Enter a valid email address.';
      if (typeof data.map_url === 'string' && data.map_url !== '' && !MAP_URL.test(data.map_url)) errors.map_url = 'Use a Google Maps link that starts with https://www.google.com/maps/.';
      return errors;
    },
  },
  contact_inquiries: {
    key: 'contact_inquiries',
    table: 'contact_inquiries',
    title: 'Contact Inquiries',
    singular: 'inquiry',
    description: 'Messages sent from the Contact page. Only people with the inquiry permission can read them.',
    sidebarLabels: ['Contact Inquiries'],
    categoryTable: null,
    flow: 'simple',
    special: 'inquiries',
    fields: [],
    publicHref: () => '/contact',
    revalidate: { paths: ['/contact'], pages: [] },
  },
  faqs: {
    key: 'faqs',
    table: 'faqs',
    title: 'FAQs',
    singular: 'question',
    description: 'Frequently asked questions shown on the Contact page. Publish each question when its answer is verified.',
    sidebarLabels: ['FAQs'],
    categoryTable: null,
    flow: 'simple',
    list: { titleColumn: 'question', hasSlug: false, hasCategory: false, hasOwner: false, hasReview: false, hasCreatedAt: false },
    fields: [
      { name: 'question', label: 'Question', type: 'textarea', required: true, max: 500, rows: 2, wide: true },
      { name: 'answer', label: 'Answer', type: 'textarea', required: true, max: 5000, rows: 6, wide: true },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/contact',
    revalidate: { paths: ['/contact'], pages: [] },
  },
  emergency_contacts: {
    key: 'emergency_contacts',
    table: 'emergency_contacts',
    title: 'Emergency Information',
    singular: 'hotline',
    description: 'Emergency hotlines shown on the Contact page. Check each number before publishing.',
    sidebarLabels: ['Emergency Information'],
    categoryTable: null,
    flow: 'simple',
    list: { titleColumn: 'name', hasSlug: false, hasCategory: false, hasOwner: false, hasReview: false, hasCreatedAt: false },
    fields: [
      { name: 'name', label: 'Service name', type: 'text', required: true, max: 120 },
      { name: 'phone', label: 'Phone number', type: 'text', required: true, max: 35 },
      { name: 'description', label: 'Description (optional)', type: 'textarea', max: 500, rows: 2, wide: true },
      { name: 'display_order', label: 'Display order', type: 'number', min: 0, max: 9999 },
    ],
    publicHref: () => '/contact',
    revalidate: { paths: ['/contact', '/'], pages: [] },
  },
};

export const INQUIRY_STATUSES = ['new', 'in_progress', 'resolved', 'archived'] as const;

// Applied last, once every module is defined.
const UPLOAD_IMAGE_FIELDS = new Set(['image_path', 'banner_path', 'photo_path', 'cover_path', 'thumbnail_path', 'hall_image_path']);
const IMAGE_HELP = 'JPG, PNG or WebP, up to 5 MB. Choose a new file to replace it.';

// Every image field becomes an upload field, and file_path becomes a PDF upload.
for (const registry of [cmsModules, cmsGenericModules, cmsServiceModules, cmsProjectModules, cmsSkModules, cmsKeyedModules, cmsCatalogModules, cmsGalleryModules, cmsDocumentModules, cmsContactModules]) {
  for (const def of Object.values(registry)) {
    def.fields = def.fields.map((f) => {
      if (UPLOAD_IMAGE_FIELDS.has(f.name) && f.type === 'text') return { ...f, type: 'image', help: IMAGE_HELP };
      if (f.name === 'file_path' && f.type === 'text') return { ...f, type: 'document', help: 'PDF only, up to 10 MB.' };
      return f;
    });
  }
}


// ---------------------------------------------------------------- user accounts and activity (Phase 16.2.10)
function adminScreen(key: string, title: string, sidebar: string, special: 'users' | 'activity', presetStatus?: string): CmsModuleDef {
  return {
    key,
    table: special === 'users' ? 'profiles' : 'activity_logs',
    title,
    singular: 'account',
    description: special === 'users'
      ? 'Accounts, roles and access. Approve, suspend, change roles, manage Content Editor modules, and send password resets. Only the Super Admin signed in with MFA can use this screen.'
      : 'Recent account and content actions, newest first.',
    sidebarLabels: sidebar ? [sidebar] : [],
    categoryTable: null,
    flow: 'simple',
    special,
    presetStatus,
    fields: [],
    publicHref: () => '/',
    revalidate: { paths: [], pages: [] },
  };
}

export const cmsAdminModules: Record<string, CmsModuleDef> = {
  users: adminScreen('users', 'User Management', 'User Management', 'users'),
  users_pending: adminScreen('users_pending', 'Pending Approvals', '', 'users', 'pending'),
  users_active: adminScreen('users_active', 'Active Accounts', '', 'users', 'active'),
  users_suspended: adminScreen('users_suspended', 'Suspended Accounts', '', 'users', 'suspended'),
  activity: adminScreen('activity', 'Activity Logs', 'Activity Logs', 'activity'),
  published_content: {
    key: 'published_content',
    table: 'published_content',
    title: 'Published Content',
    singular: 'item',
    description: 'Everything saved as a draft or waiting for review, across all modules. Select items and publish them in one step.',
    sidebarLabels: ['Published Content'],
    categoryTable: null,
    flow: 'simple',
    special: 'published',
    fields: [],
    publicHref: () => '/',
    revalidate: { paths: [], pages: [] },
  },
  content_approvals: {
    key: 'content_approvals',
    table: 'content_approvals',
    title: 'Content Approvals',
    singular: 'item',
    description: 'Items waiting for review or publication, your notifications, and recent approval activity. You only see the content your role may review.',
    sidebarLabels: ['Content Approvals', 'SK Content Approvals'],
    categoryTable: null,
    flow: 'simple',
    special: 'approvals',
    fields: [],
    publicHref: () => '/',
    revalidate: { paths: [], pages: [] },
  },
};
