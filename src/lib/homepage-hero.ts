// Hero banner rules shared by the admin editor, server actions and the public homepage.
// The database functions repeat these checks, so a browser cannot bypass them.

export type HeroButton = { label: string; href: string; visible: boolean };
export type HeroPosition = 'center' | 'top' | 'bottom';
export type HeroOverlay = 'light' | 'medium' | 'strong';
export type HeroSettings = {
  primary: HeroButton;
  secondary: HeroButton;
  image_position: HeroPosition;
  overlay: HeroOverlay;
};
export type HeroContent = {
  title: string;
  subtitle: string;
  body: string;
  image_path: string | null;
  settings: HeroSettings;
};

export const HERO_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const HERO_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

const IMAGE_PATH = /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/;
const SAFE_HREF = /^\/[a-zA-Z0-9/_#?=&.-]{0,199}$/;

const POSITION_CSS: Record<HeroPosition, string> = {
  center: 'center center',
  top: 'center top',
  bottom: 'center bottom',
};

const OVERLAY_CSS: Record<HeroOverlay, string> = {
  light: 'linear-gradient(90deg,rgba(255,255,255,.88),rgba(255,255,255,.4),rgba(255,255,255,.05))',
  medium: 'linear-gradient(90deg,rgba(255,255,255,.94),rgba(255,255,255,.56),rgba(255,255,255,.1))',
  strong: 'linear-gradient(90deg,rgba(255,255,255,.98),rgba(255,255,255,.75),rgba(255,255,255,.3))',
};

export const HERO_DEFAULTS: HeroContent = {
  title: 'A United Community for a Brighter Tomorrow',
  subtitle: '',
  body: 'Sama-sama para sa mas maunlad, ligtas, at maayos na komunidad.',
  image_path: null,
  settings: {
    primary: { label: 'Our Barangay →', href: '/about', visible: true },
    secondary: { label: 'Explore Services', href: '/services', visible: true },
    image_position: 'center',
    overlay: 'medium',
  },
};

export function isSafeInternalHref(value: unknown): value is string {
  return typeof value === 'string' && SAFE_HREF.test(value) && !value.includes('//') && !value.includes('..');
}

export function isValidHeroImagePath(value: unknown): value is string {
  return typeof value === 'string' && IMAGE_PATH.test(value);
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function readButton(value: unknown, fallback: HeroButton): HeroButton {
  if (!value || typeof value !== 'object') return fallback;
  const o = value as Record<string, unknown>;
  return {
    label: text(o.label, fallback.label),
    href: text(o.href, fallback.href),
    visible: typeof o.visible === 'boolean' ? o.visible : fallback.visible,
  };
}

// Fills in defaults for anything missing, so older rows still render.
export function resolveHeroSettings(raw: unknown): HeroSettings {
  const o = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const position = o.image_position;
  const overlay = o.overlay;
  return {
    primary: readButton(o.primary, HERO_DEFAULTS.settings.primary),
    secondary: readButton(o.secondary, HERO_DEFAULTS.settings.secondary),
    image_position: position === 'top' || position === 'bottom' || position === 'center' ? position : 'center',
    overlay: overlay === 'light' || overlay === 'strong' || overlay === 'medium' ? overlay : 'medium',
  };
}

export function normalizeHero(row: Partial<Record<'title' | 'subtitle' | 'body' | 'image_path' | 'settings', unknown>> | null | undefined): HeroContent {
  return {
    title: text(row?.title, ''),
    subtitle: text(row?.subtitle, ''),
    body: text(row?.body, ''),
    image_path: typeof row?.image_path === 'string' && row.image_path ? row.image_path : null,
    settings: resolveHeroSettings(row?.settings),
  };
}

export function validateHeroContent(input: unknown):
  | { ok: true; value: HeroContent }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid hero content.' };
  const o = input as Record<string, unknown>;

  const title = text(o.title, '').trim();
  const subtitle = text(o.subtitle, '').trim();
  const body = text(o.body, '').trim();
  if (title.length < 1 || title.length > 120) return { ok: false, error: 'The heading must be 1 to 120 characters.' };
  if (subtitle.length > 200) return { ok: false, error: 'The subtitle must be 200 characters or fewer.' };
  if (body.length > 600) return { ok: false, error: 'The description must be 600 characters or fewer.' };

  const imagePath = o.image_path === null || o.image_path === '' ? null : o.image_path;
  if (imagePath !== null && !isValidHeroImagePath(imagePath)) return { ok: false, error: 'Invalid image reference.' };

  if (!o.settings || typeof o.settings !== 'object') return { ok: false, error: 'Button and layout settings are missing.' };
  const s = o.settings as Record<string, unknown>;
  if (s.image_position !== 'center' && s.image_position !== 'top' && s.image_position !== 'bottom') {
    return { ok: false, error: 'Invalid image position.' };
  }
  if (s.overlay !== 'light' && s.overlay !== 'medium' && s.overlay !== 'strong') {
    return { ok: false, error: 'Invalid image overlay.' };
  }

  const buttons: HeroButton[] = [];
  for (const key of ['primary', 'secondary'] as const) {
    const b = s[key];
    if (!b || typeof b !== 'object') return { ok: false, error: 'Button settings are missing.' };
    const btn = b as Record<string, unknown>;
    const label = text(btn.label, '').trim();
    const href = text(btn.href, '').trim();
    if (label.length < 1 || label.length > 40) return { ok: false, error: 'Button labels must be 1 to 40 characters.' };
    if (!isSafeInternalHref(href)) {
      return { ok: false, error: 'Button destinations must be internal page links such as /services.' };
    }
    if (typeof btn.visible !== 'boolean') return { ok: false, error: 'Button visibility is missing.' };
    buttons.push({ label, href, visible: btn.visible });
  }

  return {
    ok: true,
    value: {
      title,
      subtitle,
      body,
      image_path: imagePath as string | null,
      settings: {
        primary: buttons[0],
        secondary: buttons[1],
        image_position: s.image_position,
        overlay: s.overlay,
      },
    },
  };
}

export function visibleHeroButtons(settings: HeroSettings): HeroButton[] {
  return [settings.primary, settings.secondary].filter(
    (b) => b.visible && b.label.trim().length > 0 && isSafeInternalHref(b.href),
  );
}

export function heroBackgroundStyle(imageUrl: string, settings: HeroSettings): { backgroundImage: string; backgroundPosition: string } {
  return {
    backgroundImage: `${OVERLAY_CSS[settings.overlay]}, url("${imageUrl}")`,
    backgroundPosition: POSITION_CSS[settings.image_position],
  };
}

// Public URL of an image in the public-images bucket. Returns null for anything that is not a valid stored path.
export function heroImagePublicUrl(path: string | null | undefined, supabaseUrl: string): string | null {
  if (!isValidHeroImagePath(path) || !/^https?:\/\//.test(supabaseUrl)) return null;
  return `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/public/public-images/${path}`;
}
