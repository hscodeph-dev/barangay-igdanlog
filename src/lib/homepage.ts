import { createClient } from '@supabase/supabase-js';
import { heroImagePublicUrl } from '@/lib/homepage-hero';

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
};

const EMPTY: HomeData = { items: [], sections: [], available: false, heroImageUrl: null };

// Published content only. Drafts are stored in tables that anonymous visitors cannot read.
export async function getHomepageData(): Promise<HomeData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return EMPTY;

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const [items, sections] = await Promise.all([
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
    ]);
    if (items.error || sections.error) return EMPTY;

    const sectionRows = (sections.data ?? []) as HomeSection[];
    const hero = sectionRows.find((s) => s.section_key === 'hero');
    return {
      items: (items.data ?? []) as HomeItem[],
      sections: sectionRows,
      available: true,
      heroImageUrl: heroImagePublicUrl(hero?.image_path ?? null, url),
    };
  } catch {
    return EMPTY;
  }
}
