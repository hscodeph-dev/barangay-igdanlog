// Dynamic homepage list rules. Shared by the admin editor, server actions and the public homepage.
export const LIST_SECTIONS = ['announcements', 'news', 'events', 'tournaments', 'projects', 'programs', 'gallery'] as const;
export type ListKey = (typeof LIST_SECTIONS)[number];

export const LIST_SOURCE: Record<ListKey, string> = {
  announcements: 'announcements',
  news: 'news',
  events: 'events',
  tournaments: 'tournaments',
  projects: 'projects',
  programs: 'programs',
  gallery: 'gallery_photos',
};

export const LIST_CAP: Record<ListKey, number> = {
  announcements: 3, news: 3, events: 4, tournaments: 3, projects: 3, programs: 4, gallery: 6,
};

export const LIST_LABEL: Record<ListKey, string> = {
  announcements: 'Latest announcements',
  news: 'Latest news',
  events: 'Upcoming events',
  tournaments: 'Featured tournaments',
  projects: 'Featured projects',
  programs: 'Community programs',
  gallery: 'Photo highlights',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type ListItemRef = { source: string; id: string; featured: boolean };
export type ListContent = { visible: boolean; items: ListItemRef[] };

export function isListKey(value: unknown): value is ListKey {
  return typeof value === 'string' && (LIST_SECTIONS as readonly string[]).includes(value);
}

export function readListContent(rawItems: unknown, visible: unknown): ListContent {
  const items: ListItemRef[] = Array.isArray(rawItems)
    ? rawItems.flatMap((i): ListItemRef[] => {
        if (!i || typeof i !== 'object') return [];
        const o = i as Record<string, unknown>;
        return typeof o.source === 'string' && typeof o.id === 'string'
          ? [{ source: o.source, id: o.id, featured: o.featured === true }]
          : [];
      })
    : [];
  return { visible: typeof visible === 'boolean' ? visible : true, items };
}

export function validateListContent(section: ListKey, input: unknown):
  | { ok: true; value: ListContent }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid list content.' };
  const o = input as Record<string, unknown>;
  if (typeof o.visible !== 'boolean') return { ok: false, error: 'Section visibility is missing.' };
  if (!Array.isArray(o.items)) return { ok: false, error: 'List items are missing.' };
  if (o.items.length > LIST_CAP[section]) {
    return { ok: false, error: `This list can show up to ${LIST_CAP[section]} items.` };
  }

  const seen = new Set<string>();
  const items: ListItemRef[] = [];
  for (const raw of o.items) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Each list item must be an object.' };
    const i = raw as Record<string, unknown>;
    if (i.source !== LIST_SOURCE[section]) return { ok: false, error: 'That item does not belong in this list.' };
    if (typeof i.id !== 'string' || !UUID.test(i.id)) return { ok: false, error: 'Choose items from the list.' };
    if (seen.has(i.id)) return { ok: false, error: 'Each item can appear only once in a list.' };
    seen.add(i.id);
    if (typeof i.featured !== 'boolean') return { ok: false, error: 'Featured setting is missing.' };
    items.push({ source: i.source, id: i.id, featured: i.featured });
  }
  return { ok: true, value: { visible: o.visible, items } };
}
