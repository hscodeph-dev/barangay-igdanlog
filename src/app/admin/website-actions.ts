'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { classifyError } from '@/lib/cms/messages';

/** Save the website name and tagline and publish them. The database checks the caller (Super Admin, MFA). */
export async function saveWebsiteIdentity(fd: FormData): Promise<void> {
  const clean = (v: FormDataEntryValue | null, max: number) =>
    typeof v === 'string' ? v.replace(/\u0000/g, '').replace(/[\r\n]+/g, ' ').trim().slice(0, max) : '';
  const name = clean(fd.get('websiteName'), 100);
  const tagline = clean(fd.get('tagline'), 160);

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('save_website_identity', { p_name: name, p_tagline: tagline });
  if (result.error) {
    console.error('Website identity save failed', result.error.code);
    redirect(`/admin/customization?error=${classifyError(result.error.message)}`);
  }
  // The public pages are cached; refresh every page so the new name shows at once.
  revalidatePath('/', 'layout');
  redirect('/admin/customization?notice=identity_saved');
}
