// Welcome message and Barangay introduction rules. Shared by the admin editor, server actions and the public homepage.
import { isSafeInternalHref } from '@/lib/homepage-hero';

export type TextSectionKey = 'welcome' | 'introduction';
export type TextButton = { label: string; href: string; visible: boolean };
export type TextContent = { title: string; body: string; visible: boolean; button: TextButton };

export const TEXT_SECTION_LABELS: Record<TextSectionKey, string> = {
  welcome: 'Welcome message',
  introduction: 'Barangay introduction',
};

export function isTextSectionKey(value: unknown): value is TextSectionKey {
  return value === 'welcome' || value === 'introduction';
}

export function normalizeText(raw: {
  title?: unknown; body?: unknown; visible?: unknown; button?: unknown;
} | null | undefined): TextContent {
  const b = raw?.button && typeof raw.button === 'object' ? (raw.button as Record<string, unknown>) : {};
  return {
    title: typeof raw?.title === 'string' ? raw.title : '',
    body: typeof raw?.body === 'string' ? raw.body : '',
    visible: typeof raw?.visible === 'boolean' ? raw.visible : true,
    button: {
      label: typeof b.label === 'string' ? b.label : '',
      href: typeof b.href === 'string' ? b.href : '',
      visible: typeof b.visible === 'boolean' ? b.visible : false,
    },
  };
}

// Published row -> editor content. The live visibility flag is the row's enabled column.
export function publishedToText(row: { title?: unknown; body?: unknown; enabled?: unknown; settings?: unknown } | null | undefined): TextContent {
  const settings = row?.settings && typeof row.settings === 'object' ? (row.settings as Record<string, unknown>) : {};
  return normalizeText({ title: row?.title, body: row?.body, visible: row?.enabled, button: settings.button });
}

export function validateTextContent(input: unknown):
  | { ok: true; value: TextContent }
  | { ok: false; error: string } {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid section content.' };
  const o = input as Record<string, unknown>;

  const title = typeof o.title === 'string' ? o.title.trim() : '';
  const body = typeof o.body === 'string' ? o.body.trim() : '';
  if (title.length < 1 || title.length > 120) return { ok: false, error: 'The heading must be 1 to 120 characters.' };
  if (body.length > 1200) return { ok: false, error: 'The text must be 1200 characters or fewer.' };
  if (typeof o.visible !== 'boolean') return { ok: false, error: 'Section visibility is missing.' };

  if (!o.button || typeof o.button !== 'object') return { ok: false, error: 'Button settings are missing.' };
  const b = o.button as Record<string, unknown>;
  const label = typeof b.label === 'string' ? b.label.trim() : '';
  const href = typeof b.href === 'string' ? b.href.trim() : '';
  if (label.length > 40) return { ok: false, error: 'Button labels must be 40 characters or fewer.' };
  if (href !== '' && !isSafeInternalHref(href)) {
    return { ok: false, error: 'Button destinations must be internal page links such as /services.' };
  }
  if (typeof b.visible !== 'boolean') return { ok: false, error: 'Button visibility is missing.' };
  if (b.visible && (label === '' || href === '')) {
    return { ok: false, error: 'A visible button needs a label and a destination.' };
  }

  return {
    ok: true,
    value: { title, body, visible: o.visible, button: { label, href, visible: b.visible } },
  };
}

// The button shown on the public site, or null when it should not appear.
export function introButton(settings: unknown): { label: string; href: string } | null {
  if (!settings || typeof settings !== 'object') return null;
  const b = (settings as Record<string, unknown>).button;
  if (!b || typeof b !== 'object') return null;
  const btn = b as Record<string, unknown>;
  if (btn.visible !== true) return null;
  const label = typeof btn.label === 'string' ? btn.label.trim() : '';
  const href = typeof btn.href === 'string' ? btn.href : '';
  if (!label || !isSafeInternalHref(href)) return null;
  return { label, href };
}
