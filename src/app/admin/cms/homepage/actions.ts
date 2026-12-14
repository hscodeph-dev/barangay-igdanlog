'use server';

import { revalidatePath } from 'next/cache';
import { requireApprovedUser } from '@/lib/auth/guard';
import { validateHeroContent, type HeroContent } from '@/lib/homepage-hero';

export type HeroActionResult = { ok: true; message: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Database messages written for the admin are shown as they are. Anything else becomes a generic message.
function friendly(error: { message?: string } | null): string {
  const message = error?.message ?? '';
  if (/Multi-factor/i.test(message)) return 'Multi-factor sign-in is required before you can change the homepage.';
  if (/not allowed/i.test(message)) return 'Your account is not allowed to change the homepage.';
  if (/Sign in/i.test(message)) return 'Your session has ended. Sign in again.';
  if (/must be|are missing|Invalid|not been uploaded|no draft|not found|Button|image position|overlay/i.test(message)) {
    return message;
  }
  return 'The change could not be saved. Please try again.';
}

export async function saveHeroDraft(input: HeroContent): Promise<HeroActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);
  const checked = validateHeroContent(input);
  if (!checked.ok) return { ok: false, error: checked.error };

  const { error } = await client.rpc('homepage_hero_save_draft', { p_content: checked.value });
  if (error) return { ok: false, error: friendly(error) };

  return { ok: true, message: 'Draft saved. The public homepage has not changed.' };
}

export async function publishHero(): Promise<HeroActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);

  const { error } = await client.rpc('homepage_hero_publish');
  if (error) return { ok: false, error: friendly(error) };

  revalidatePath('/');
  revalidatePath('/admin/cms/homepage');
  return { ok: true, message: 'Published. The public homepage now shows this banner.' };
}

export async function restoreHeroRevision(revisionId: string): Promise<HeroActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);
  if (typeof revisionId !== 'string' || !UUID.test(revisionId)) {
    return { ok: false, error: 'Choose a valid earlier version.' };
  }

  const { error } = await client.rpc('homepage_hero_restore_draft', { p_revision: revisionId });
  if (error) return { ok: false, error: friendly(error) };

  revalidatePath('/admin/cms/homepage');
  return { ok: true, message: 'Earlier version loaded into the draft. Review it, then publish when ready.' };
}
