'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { adminAuthClient } from '@/lib/auth/admin-api';
import { classifyError } from '@/lib/cms/messages';
import { ACCOUNT_ROLES, MODULE_KEYS } from '@/lib/auth/account-rules';

// Account management for the Super Admin. Every database call checks the caller again
// (active Super Admin, MFA). Only the invitation and the deletion use the service-role key,
// and only after the database check for that action has passed.

const DECISIONS = ['approved', 'rejected', 'suspended', 'reactivated'] as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const USERS_PAGE = /^\/admin\/dashboard\/[a-z0-9-]+$/;

function safeReturnTo(value: FormDataEntryValue | null): string | null {
  return typeof value === 'string' && USERS_PAGE.test(value) ? value : null;
}

function text(fd: FormData, name: string, max: number): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : '';
}

function back(returnTo: string, view: string | null, extra: Record<string, string>): never {
  const params = new URLSearchParams();
  if (view && UUID.test(view)) params.set('view', view);
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  redirect(`${returnTo}?${params.toString()}`);
}

async function session() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  return { client, user };
}

/** Run one database call; on failure send the user back with a friendly code. */
async function call(client: Awaited<ReturnType<typeof createClient>>, fn: string, args: Record<string, unknown>, returnTo: string, view: string | null) {
  const result = await client.rpc(fn, args);
  if (result.error) {
    console.error('Account action failed', fn, result.error.code);
    back(returnTo, view, { error: classifyError(result.error.message) });
  }
  return result;
}

export async function reviewAccount(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  const decision = text(fd, 'decision', 20);
  const role = text(fd, 'role', 40);
  if (!UUID.test(id) || !(DECISIONS as readonly string[]).includes(decision)) back(returnTo, id, { error: 'invalid' });
  if ((decision === 'approved' || decision === 'reactivated') && !(ACCOUNT_ROLES as readonly string[]).includes(role)) {
    back(returnTo, id, { error: 'role_required' });
  }
  const { client } = await session();
  await call(client, 'admin_review_account', {
    p_user: id,
    p_decision: decision,
    p_role: role || null,
    p_reason: text(fd, 'reason', 500) || null,
  }, returnTo, id);
  revalidatePath(returnTo);
  back(returnTo, id, { notice: 'account_updated' });
}

export async function changeRole(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  const role = text(fd, 'role', 40);
  if (!UUID.test(id) || !([...ACCOUNT_ROLES, 'super_admin'] as readonly string[]).includes(role)) back(returnTo, id, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_set_role', { p_user: id, p_role: role }, returnTo, id);
  back(returnTo, id, { notice: 'role_changed' });
}

export async function saveModules(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  if (!UUID.test(id)) back(returnTo, null, { error: 'invalid' });
  const modules = fd.getAll('module').filter((m): m is string => typeof m === 'string' && (MODULE_KEYS as readonly string[]).includes(m));
  const { client } = await session();
  await call(client, 'admin_set_modules', { p_user: id, p_modules: modules }, returnTo, id);
  back(returnTo, id, { notice: 'modules_saved' });
}

export async function saveName(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  if (!UUID.test(id)) back(returnTo, null, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_update_profile', { p_user: id, p_full_name: text(fd, 'fullName', 120) }, returnTo, id);
  back(returnTo, id, { notice: 'name_saved' });
}

export async function endSessions(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  if (!UUID.test(id)) back(returnTo, null, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_revoke_sessions', { p_user: id }, returnTo, id);
  back(returnTo, id, { notice: 'sessions_ended' });
}

/** Send a password reset email. The link leads to the reset page; the password is never shown to anyone. */
export async function sendPasswordReset(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  const email = text(fd, 'email', 254).toLowerCase();
  if (!UUID.test(id) || !EMAIL.test(email)) back(returnTo, id, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_assert_super', {}, returnTo, id);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const sent = await client.auth.resetPasswordForEmail(email, { redirectTo: `${site}/admin/reset-password` });
  if (sent.error) {
    console.error('Password reset failed', sent.error.message);
    back(returnTo, id, { error: 'reset_failed' });
  }
  back(returnTo, id, { notice: 'reset_sent' });
}

/** Invite a new person by email. Their account waits as pending until a Super Admin approves it. */
export async function inviteAccount(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const email = text(fd, 'email', 254).toLowerCase();
  const fullName = text(fd, 'fullName', 120);
  if (!EMAIL.test(email) || fullName.length < 2) back(returnTo, null, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_assert_super', {}, returnTo, null);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const invited = await adminAuthClient().auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${site}/admin/login`,
  });
  if (invited.error) {
    console.error('Invite failed', invited.error.message);
    back(returnTo, null, { error: 'invite_failed' });
  }
  back(returnTo, null, { notice: 'invited' });
}

/** Delete a login account. The database refuses your own account and the last active Super Admin. */
export async function deleteAccount(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const id = text(fd, 'userId', 40);
  if (!UUID.test(id)) back(returnTo, null, { error: 'invalid' });
  const { client } = await session();
  await call(client, 'admin_assert_can_delete', { p_user: id }, returnTo, null);
  // The service-role key lives only on the server. If it is not configured, say so clearly.
  let admin: ReturnType<typeof adminAuthClient>;
  try {
    admin = adminAuthClient();
  } catch {
    console.error('SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL is not set');
    back(returnTo, null, { error: 'delete_not_configured' });
  }
  const removed = await admin.auth.admin.deleteUser(id);
  if (removed.error) {
    console.error('Account delete failed', removed.error.message);
    back(returnTo, null, { error: 'delete_failed' });
  }
  back(returnTo, null, { notice: 'account_deleted' });
}

const ALL_ROLES = [...ACCOUNT_ROLES, 'super_admin'] as const;

/**
 * Add a new account. The person receives an invitation email to set their own password, and the
 * account is set to active with the chosen role. Only Super Admins may do this (database check).
 * If the role cannot be set, the invited account is removed again so no half-made account is left.
 */
export async function createAccount(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const fullName = text(fd, 'fullName', 120);
  const email = text(fd, 'email', 254).toLowerCase();
  const role = text(fd, 'role', 40);
  if (fullName.length < 2 || !EMAIL.test(email) || !(ALL_ROLES as readonly string[]).includes(role)) {
    back(returnTo, null, { error: 'invalid' });
  }
  const { client } = await session();
  await call(client, 'admin_assert_super', {}, returnTo, null);

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  let admin: ReturnType<typeof adminAuthClient>;
  try {
    admin = adminAuthClient();
  } catch {
    back(returnTo, null, { error: 'delete_not_configured' });
  }
  const invited = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName, created_by_admin: 'true' },
    redirectTo: `${site}/admin/login`,
  });
  const newId = invited.data?.user?.id;
  if (invited.error || !newId) {
    console.error('Invite failed', invited.error?.message);
    back(returnTo, null, { error: 'invite_failed' });
  }

  const finished = await client.rpc('admin_finish_new_account', { p_user: newId, p_role: role, p_full_name: fullName });
  if (finished.error) {
    console.error('Finish account failed', finished.error.code, finished.error.message);
    await admin.auth.admin.deleteUser(newId);
    back(returnTo, null, { error: classifyError(finished.error.message) });
  }
  back(returnTo, null, { notice: role === 'super_admin' ? 'super_created' : 'account_created' });
}
