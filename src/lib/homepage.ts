import { createClient } from '@supabase/supabase-js';
import { heroImagePublicUrl } from '@/lib/homepage-hero';
import { visibleQuickCards, type QuickCard } from '@/lib/homepage-quick';
import { LIST_CAP, LIST_SECTIONS, LIST_SOURCE, type ListKey } from '@/lib/homepage-lists';

export type HomeItem = {
  id: string;
  section_key: string;
  title: string;
  summary: string;
  category: string | null;
  image_path: string | null;
  destination_href: string | null;
  event_date: string | null;
  venue: string | null;
  status_label: string | null;
  metric_value: string | null;
  metric_label: string | null;
  progress_percent: number | null;
};

export type HomeSection = {
  section_key: string;
  title: string;
  subtitle?: string;
  body: string;
  image_path: string | null;
  settings?: unknown;
};

export type HomeData = {
  items: HomeItem[];
  sections: HomeSection[];
  available: boolean;
  heroImageUrl: string | null;
  // null = no published row yet (show the default cards); [] = section hidden or no visible cards.
  quickAccessCards: QuickCard[] | null;
  // List sections that are published as hidden. They are not shown at all.
  hiddenSections: string[];
};

const EMPTY: HomeData = {
  items: [], sections: [], available: false, heroImageUrl: null, quickAccessCards: null, hiddenSections: [],
};

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : null);

// Columns read from each content table, and how each row becomes a homepage item.
const LIST_COLUMNS: Record<string, string> = {
  announcements: 'id,title,excerpt,image_path',
  news: 'id,slug,title,excerpt,image_path',
  events: 'id,slug,title,summary,image_path,starts_at,location',
  tournaments: 'id,slug,title,sport,description',
  projects: 'id,slug,title,summary,image_path,status',
  programs: 'id,slug,title,summary,image_path',
  gallery_photos: 'id,title,caption,image_path',
  // Verified statistics show their value, reference date and source. Emergency contacts show name, phone and description.
  population_statistics: 'id,title:metric_label,metric_value,as_of_date,source_label',
  emergency_contacts: 'id,title:name,phone,description',
};

function toItem(section: ListKey, table: string, r: Row): HomeItem | null {
  const id = str(r.id);
  const title = str(r.title);
  if (!id || !title) return null;
  const base: HomeItem = {
    id, section_key: section, title, summary: '', category: null, image_path: str(r.image_path),
    destination_href: null, event_date: null, venue: null, status_label: null,
    metric_value: null, metric_label: null, progress_percent: null,
  };
  const slug = str(r.slug);
  switch (table) {
    case 'announcements': return { ...base, summary: str(r.excerpt) ?? '', destination_href: '/news' };
    case 'news': return { ...base, summary: str(r.excerpt) ?? '', destination_href: slug ? `/news/${slug}` : null };
    case 'events': return {
      ...base, summary: str(r.summary) ?? '', event_date: str(r.starts_at), venue: str(r.location),
      destination_href: slug ? `/events/${slug}` : null,
    };
    case 'tournaments': return {
      ...base, category: str(r.sport), summary: str(r.description) ?? '',
      destination_href: slug ? `/tournaments/${slug}` : null,
    };
    case 'projects': return {
      ...base, summary: str(r.summary) ?? '', status_label: str(r.status),
      destination_href: slug ? `/projects/${slug}` : null,
    };
    case 'programs': return {
      ...base, summary: str(r.summary) ?? '', destination_href: slug ? `/projects/programs/${slug}` : null,
    };
    case 'gallery_photos': return { ...base, summary: str(r.caption) ?? '', destination_href: '/gallery' };
    case 'population_statistics': {
      const value = typeof r.metric_value === 'number' ? r.metric_value.toLocaleString('en-PH') : (str(r.metric_value) ?? '');
      const asOf = str(r.as_of_date);
      const source = str(r.source_label);
      return {
        ...base,
        metric_value: value,
        metric_label: asOf ? `As of ${asOf}` : null,
        summary: source ? `Source: ${source}` : '',
      };
    }
    case 'emergency_contacts': return {
      ...base, summary: str(r.description) ?? '', status_label: str(r.phone),
    };
    default: return null;
  }
}

// Public homepage. Published content only: drafts are kept in tables anonymous visitors cannot read,
// and the content tables' own read rules also hide unpublished or not-yet-due items.
export async function getHomepageData(): Promise<HomeData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return EMPTY;

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const [items, sections, quick, lists] = await Promise.all([
      db
        .from('homepage_items')
        .select('id,section_key,title,summary,category,image_path,destination_href,event_date,venue,status_label,metric_value,metric_label,progress_percent')
        .eq('publication_status', 'published')
        .order('display_order')
        .limit(120),
      db
        .from('homepage_sections')
        .select('section_key,title,subtitle,body,image_path,settings')
        .eq('publication_status', 'published')
        .eq('enabled', true)
        .order('display_order'),
      db
        .from('homepage_sections')
        .select('settings,enabled')
        .eq('section_key', 'quick_access')
        .eq('publication_status', 'published')
        .maybeSingle(),
      db
        .from('homepage_sections')
        .select('section_key,enabled,settings')
        .in('section_key', [...LIST_SECTIONS])
        .eq('publication_status', 'published'),
    ]);
    if (items.error || sections.error || quick.error) return EMPTY;

    const sectionRows = (sections.data ?? []) as HomeSection[];
    const hero = sectionRows.find((s) => s.section_key === 'hero');

    const quickRow = quick.data as { settings?: unknown; enabled?: boolean } | null;
    const quickAccessCards: QuickCard[] | null = quickRow
      ? (quickRow.settings as { visible?: unknown } | null)?.visible === false
        ? []
        : visibleQuickCards((quickRow.settings as { cards?: unknown } | null)?.cards).map((c) => ({
            ...c,
            icon_url: heroImagePublicUrl(c.icon_image ?? null, url),
          }))
      : null;

    // Lists with a published selection use it. Other lists keep the items already in homepage_items.
    const hiddenSections: string[] = [];
    const selectedItems: HomeItem[] = [];
    const selectedSections = new Set<string>();
    const listRows = lists.error ? [] : ((lists.data ?? []) as { section_key: string; enabled: boolean; settings: unknown }[]);
    for (const row of listRows) {
      const section = row.section_key as ListKey;
      selectedSections.add(section);
      if ((row.settings as { visible?: unknown } | null)?.visible === false) {
        hiddenSections.push(section);
        continue;
      }
      const refs = (((row.settings as { items?: unknown } | null)?.items) ?? []) as { source?: unknown; id?: unknown; featured?: unknown }[];
      const ids = refs.map((r) => str(r.id)).filter((v): v is string => v !== null);
      if (ids.length === 0) continue;

      const table = LIST_SOURCE[section];
      const { data, error } = await db.from(table).select(LIST_COLUMNS[table]).in('id', ids);
      if (error || !data) continue;
      const byId = new Map((data as unknown as Row[]).map((r) => [str(r.id), r] as const));

      const ordered = refs
        .map((r, index) => ({ ref: r, index }))
        .filter(({ ref }) => byId.has(str(ref.id)))
        .sort((a, b) => Number(b.ref.featured === true) - Number(a.ref.featured === true) || a.index - b.index)
        .map(({ ref }) => toItem(section, table, byId.get(str(ref.id)) as Row))
        .filter((i): i is HomeItem => i !== null)
        .slice(0, LIST_CAP[section]);
      selectedItems.push(...ordered);
    }

    return {
      items: [...(items.data ?? []).filter((i) => !selectedSections.has((i as HomeItem).section_key)), ...selectedItems] as HomeItem[],
      sections: sectionRows,
      available: true,
      heroImageUrl: heroImagePublicUrl(hero?.image_path ?? null, url),
      quickAccessCards,
      hiddenSections,
    };
  } catch {
    return EMPTY;
  }
}
