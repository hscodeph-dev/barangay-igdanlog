import {createClient} from '@supabase/supabase-js';
export type WebsiteCustomization={website_name:string;tagline:string;logo_path:string|null;favicon_path:string|null;contact_email:string|null;contact_phone:string|null;footer_text:string|null;primary_color:string;secondary_color:string;hero_path:string|null};
export const defaults:WebsiteCustomization={website_name:'Barangay Igdanlog',tagline:'',logo_path:null,favicon_path:null,contact_email:null,contact_phone:null,footer_text:null,primary_color:'#005c40',secondary_color:'#102149',hero_path:null};
export async function getPublishedCustomization():Promise<WebsiteCustomization>{
  const db = publicDb();
  if (!db) return defaults;
  try {
    const [settings, appearance] = await Promise.all([
      db.from('website_settings').select('website_name,tagline,logo_path,favicon_path,contact_email,contact_phone,footer_text').eq('publication_status','published').maybeSingle(),
      db.from('website_appearance').select('primary_color,secondary_color,hero_path').maybeSingle(),
    ]);
    if (settings.error || appearance.error) return defaults;
    return {...defaults, ...settings.data, ...appearance.data};
  } catch {
    return defaults;
  }
}
export function safeLocalAsset(path:string|null){return path&&/^\/(?:images|media\/public-(?:images|documents))\/[a-zA-Z0-9_./-]+\.(png|jpg|jpeg|webp|ico)$/i.test(path)&&!path.includes('..')?path:null}

// Navigation and social links for the public pages. Only enabled items are returned.
// If the database cannot be reached, the built-in menu is used so the site still works.
export type NavLink = { label: string; href: string };
export type SocialLink = { platform: 'facebook' | 'youtube' | 'tiktok' | 'instagram'; url: string };

function publicDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      // Public pages must never wait long on the database: stop after 3 seconds and use the
      // built-in content instead. Results are cached for 60 seconds to keep page loads fast.
      fetch: (input, init) =>
        fetch(input, { ...init, signal: AbortSignal.timeout(3000), next: { revalidate: 60 } } as RequestInit),
    },
  });
}

export async function getPublicNavigation(fallback: readonly NavLink[]): Promise<NavLink[]> {
  const db = publicDb();
  if (!db) return [...fallback];
  const { data, error } = await db.from('navigation_items').select('label,href').eq('enabled', true).order('display_order');
  if (error || !data) return [...fallback];
  return data as NavLink[];
}

export async function getPublicSocial(): Promise<SocialLink[]> {
  const db = publicDb();
  if (!db) return [];
  const { data, error } = await db.from('social_media_links').select('platform,url').eq('enabled', true);
  if (error || !data) return [];
  return data as SocialLink[];
}
