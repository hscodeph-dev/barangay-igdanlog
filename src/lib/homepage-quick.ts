// Quick access card rules. Shared by the admin editor, server actions and the public homepage.
import { isSafeInternalHref, isValidHeroImagePath } from '@/lib/homepage-hero';

export const QUICK_ICON_KEYS = [
  'services', 'calendar', 'megaphone', 'projects', 'youth', 'gallery',
  'emergency', 'home', 'info', 'contact', 'news', 'people',
] as const;
export type QuickIconKey = (typeof QUICK_ICON_KEYS)[number];

// Glyphs match the approved homepage design. Only these keys are stored, never free text.
export const QUICK_ICON_GLYPH: Record<QuickIconKey, string> = {
  services: '▤', calendar: '▦', megaphone: '◀', projects: '▰', youth: '♧', gallery: '▧',
  emergency: '✚', home: '⌂', info: 'ⓘ', contact: '✉', news: '◉', people: '☺',
};

export const QUICK_MAX_CARDS = 7;
export const QUICK_ICON_MAX_BYTES = 1024 * 1024;

export type QuickCard = {
  title: string;
  description: string;
  href: string;
  icon: QuickIconKey;
  visible: boolean;
  // Optional uploaded icon (storage path). When set, it replaces the preset icon.
  icon_image?: string | null;
  // Public URL of icon_image, added on the server for the public homepage.
  icon_url?: string | null;
};
export type QuickContent = { visible: boolean; cards: QuickCard[] };

// The seven cards shown before any published change. Same text and links as the approved design.
export const QUICK_DEFAULT_CARDS: QuickCard[] = [
  { title: 'Barangay Services', description: 'View requirements and procedures', href: '/services', icon: 'services', visible: true },
  { title: 'Events Calendar', description: 'Check upcoming activities', href: '/events', icon: 'calendar', visible: true },
  { title: 'Announcements', description: 'Stay updated with advisories', href: '/news', icon: 'megaphone', visible: true },
  { title: 'Projects & Programs', description: 'See our ongoing initiatives', href: '/projects', icon: 'projects', visible: true },
  { title: 'SK Corner', description: 'Youth for a brighter tomorrow', href: '/sk', icon: 'youth', visible: true },
  { title: 'Photo Gallery', description: 'Moments from our community', href: '/gallery', icon: 'gallery', visible: true },
  { title: 'Emergency Hotlines', description: 'Important numbers for safety', href: '/contact', icon: 'emergency', visible: true },
];

export function isQuickIcon(value: unknown): value is QuickIconKey {
  return typeof value === 'string' && (QUICK_ICON_KEYS as readonly string[]).includes(value);
}

function readCard(value: unknown): QuickCard | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  if (typeof o.title !== 'string' || typeof o.description !== 'string' || typeof o.href !== 'string') return null;
  if (!isQuickIcon(o.icon) || typeof o.visible !== 'boolean') return null;
  return {
    title: o.title, description: o.description, href: o.href, icon: o.icon, visible: o.visible,
    icon_image: typeof o.icon_image === 'string' && o.icon_image !== '' ? o.icon_image : null,
  };
}

// Public use: keeps only visible cards with safe links, up to the layout limit.
export function visibleQuickCards(raw: unknown): QuickCard[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(readCard)
    .filter((c): c is QuickCard => c !== null && c.visible && c.title.trim() !== '' && isSafeInternalHref(c.href))
    .slice(0, QUICK_MAX_CARDS);
}

// Editor use: reads the stored draft or published content, keeping hidden cards too.
export function normalizeQuickContent(raw: unknown, visibleFlag: unknown): QuickContent {
  const cards = Array.isArray(raw) ? raw.map(readCard).filter((c): c is QuickCard => c !== null) : [];
  return { visible: typeof visibleFlag === 'boolean' ? visibleFlag : true, cards: cards.slice(0, QUICK_MAX_CARDS) };
}

export function validateQuickContent(input: unknown):
  | { ok: true; value: QuickContent }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid quick access content.' };
  const o = input as Record<string, unknown>;
  if (typeof o.visible !== 'boolean') return { ok: false, error: 'Section visibility is missing.' };
  if (!Array.isArray(o.cards)) return { ok: false, error: 'Quick access cards are missing.' };
  if (o.cards.length > QUICK_MAX_CARDS) return { ok: false, error: `You can show up to ${QUICK_MAX_CARDS} quick access cards.` };
  if (o.visible && o.cards.length < 1) return { ok: false, error: 'A visible section needs at least one card.' };

  const cards: QuickCard[] = [];
  for (const item of o.cards) {
    if (!item || typeof item !== 'object') return { ok: false, error: 'Each quick access card must be an object.' };
    const c = item as Record<string, unknown>;
    const title = typeof c.title === 'string' ? c.title.trim() : '';
    const description = typeof c.description === 'string' ? c.description.trim() : '';
    const href = typeof c.href === 'string' ? c.href.trim() : '';
    if (title.length < 1 || title.length > 60) return { ok: false, error: 'Card titles must be 1 to 60 characters.' };
    if (description.length > 160) return { ok: false, error: 'Card descriptions must be 160 characters or fewer.' };
    if (!isSafeInternalHref(href)) return { ok: false, error: 'Card destinations must be internal page links such as /services.' };
    if (!isQuickIcon(c.icon)) return { ok: false, error: 'Choose an icon from the list.' };
    if (typeof c.visible !== 'boolean') return { ok: false, error: 'Card visibility is missing.' };
    const iconImage = typeof c.icon_image === 'string' && c.icon_image !== '' ? c.icon_image : null;
    if (iconImage !== null && !isValidHeroImagePath(iconImage)) return { ok: false, error: 'Invalid icon image.' };
    cards.push({ title, description, href, icon: c.icon, visible: c.visible, icon_image: iconImage });
  }
  return { ok: true, value: { visible: o.visible, cards } };
}
