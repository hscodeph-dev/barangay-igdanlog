'use server';

import { revalidatePath } from 'next/cache';
import { requireApprovedUser } from '@/lib/auth/guard';
import { isListKey, validateListContent, type ListContent, type ListKey } from '@/lib/homepage-lists';

export type ListActionResult = { ok: true; message: string } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function friendly(error: { message?: string } | null): string {
  const message = error?.message ?? '';
  if (/Multi-factor/i.test(message)) return 'Multi-factor sign-in is required before you can change the homepage.';
  if (/not allowed/i.test(message)) return 'Your account is not allowed to change the homepage.';
  if (/Sign in/i.test(message)) return 'Your session has ended. Sign in again.';
  if (/no longer published|must be|are missing|Invalid|no draft|not found|Choose|visible|up to|belong|once|Featured|Unknown/i.test(message)) {
    return message;
  }
  return 'The change could not be saved. Please try again.';
}

export async function saveListDraft(section: ListKey, input: ListContent): Promise<ListActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);
  if (!isListKey(section)) return { ok: false, error: 'Unknown homepage list.' };
  const checked = validateListContent(section, input);
  if (!checked.ok) return { ok: false, error: checked.error };

  const { error } = await client.rpc('homepage_list_save_draft', { p_section: section, p_content: checked.value });
  if (error) return { ok: false, error: friendly(error) };
  return { ok: true, message: 'Draft saved. The public homepage has not changed.' };
}

export async function publishList(section: ListKey): Promise<ListActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);
  if (!isListKey(section)) return { ok: false, error: 'Unknown homepage list.' };

  const { error } = await client.rpc('homepage_list_publish', { p_section: section });
  if (error) return { ok: false, error: friendly(error) };

  revalidatePath('/');
  revalidatePath('/admin/cms/homepage');
  return { ok: true, message: 'Published. The public homepage now shows this list.' };
}

export async function restoreListRevision(revisionId: string): Promise<ListActionResult> {
  const { client } = await requireApprovedUser(['super_admin']);
  if (typeof revisionId !== 'string' || !UUID.test(revisionId)) {
    return { ok: false, error: 'Choose a valid earlier version.' };
  }
  const { error } = await client.rpc('homepage_list_restore_draft', { p_revision: revisionId });
  if (error) return { ok: false, error: friendly(error) };

  revalidatePath('/admin/cms/homepage');
  return { ok: true, message: 'Earlier version loaded into the draft. Review it, then publish when ready.' };
}
