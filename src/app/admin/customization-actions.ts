'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { classifyError } from '@/lib/cms/messages';

// Saves for the Appearance & Customization page. Each one calls a database function that checks the
// caller (Super Admin, signed in with MFA) and validates every value before saving.

async function run(fn: string, args: Record<string, unknown>, notice: string): Promise<never> {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc(fn, args);
  if (result.error) {
    console.error('Customization save failed', fn, result.error.code);
    redirect(`/admin/customization?error=${classifyError(result.error.message)}`);
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/customization?notice=${notice}`);
}

const text = (v: FormDataEntryValue | null, max: number) =>
  typeof v === 'string' ? v.replace(/\u0000/g, '').replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '';

export async function saveNavigation(fd: FormData): Promise<void> {
  let rows: unknown;
  try {
    rows = JSON.parse(text(fd.get('items'), 20000) || '[]');
  } catch {
    redirect('/admin/customization?error=site');
  }
  if (!Array.isArray(rows)) redirect('/admin/customization?error=site');
  const items = (rows as { label?: unknown; href?: unknown; enabled?: unknown }[]).slice(0, 13).map((r) => ({
    label: typeof r.label === 'string' ? r.label.trim().slice(0, 60) : '',
    href: typeof r.href === 'string' ? r.href.trim().slice(0, 130) : '',
    enabled: r.enabled === true,
  }));
  return run('save_navigation_items', { p_items: items }, 'nav_saved');
}

export async function saveAppearance(fd: FormData): Promise<void> {
  return run('save_appearance', {
    p_primary: text(fd.get('primary'), 7),
    p_secondary: text(fd.get('secondary'), 7),
    p_hero: null,
  }, 'appearance_saved');
}

export async function saveSiteDetails(fd: FormData): Promise<void> {
  const social = (['facebook', 'youtube', 'instagram', 'tiktok'] as const).map((platform) => ({
    platform,
    url: text(fd.get(`${platform}_url`), 300),
    enabled: fd.get(`${platform}_enabled`) === 'on',
  }));
  return run('save_site_details', {
    p_email: text(fd.get('email'), 254),
    p_phone: text(fd.get('phone'), 35),
    p_footer: text(fd.get('footer'), 300),
    p_social: social,
  }, 'site_saved');
}
