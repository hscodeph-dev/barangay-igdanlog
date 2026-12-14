'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { getModule, type CmsModuleDef } from '@/lib/cms/registry';
import { isAction, actionMeta, isStatus } from '@/lib/cms/workflow';
import { classifyError, errorTexts } from '@/lib/cms/messages';
import { isUuid, parseForm } from '@/lib/cms/forms';
import { buildObjectName, checkUpload, mediaPath } from '@/lib/upload/policy';

// Server actions for the CMS screens. They run with the signed-in user's session:
// the database functions cms_save and cms_transition decide whether the action is
// allowed. Nothing here uses a privileged key, and the browser never names a table.

export type SaveState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

const RETURN_TO = /^\/admin\/(dashboard|barangay|barangay-official|sk|sk-official|editor)\/[a-z0-9-]+$/;

function safeReturnTo(value: FormDataEntryValue | null): string | null {
  return typeof value === 'string' && RETURN_TO.test(value) ? value : null;
}

/** Rebuild the list filters (search, status, page) from submitted values, never from raw text. */
function listQuery(fd: FormData): URLSearchParams {
  const params = new URLSearchParams();
  const q = fd.get('q');
  const status = fd.get('status');
  const page = fd.get('page');
  if (typeof q === 'string' && q.trim()) params.set('q', q.trim().slice(0, 80));
  if (typeof status === 'string' && isStatus(status)) params.set('status', status);
  if (typeof page === 'string' && /^\d{1,5}$/.test(page) && page !== '1') params.set('page', page);
  return params;
}

function revalidateFor(def: CmsModuleDef, returnTo: string) {
  revalidatePath(returnTo);
  for (const p of def.revalidate.paths) revalidatePath(p);
  for (const p of def.revalidate.pages) revalidatePath(p, 'page');
}

export async function saveRecord(_prev: SaveState, fd: FormData): Promise<SaveState> {
  const def = getModule(fd.get('module'));
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!def || !returnTo) return { error: errorTexts.failed };

  const rawId = fd.get('id');
  const id = typeof rawId === 'string' && rawId !== '' ? rawId : null;
  if (id !== null && !isUuid(id)) return { error: errorTexts.failed };
  const intent = fd.get('intent') === 'submit' ? 'submit' : 'draft';

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  // File fields: check the file's content and size, upload it with this user's session
  // (the storage rules decide whether this user may), then store its path in the field.
  for (const f of def.fields) {
    if (f.type !== 'image' && f.type !== 'document') continue;
    if (fd.get(`${f.name}__remove`) === 'on') {
      fd.set(f.name, '');
      continue;
    }
    const file = fd.get(`${f.name}__file`);
    if (!(file instanceof File) || file.size === 0) continue;
    const bucket = f.type === 'document' ? 'public-documents' : 'public-images';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkUpload(bucket, bytes);
    if (!check.ok) return { error: errorTexts[check.code], values: {} };
    const objectName = buildObjectName(check.ext);
    const uploaded = await client.storage.from(bucket).upload(objectName, bytes, { contentType: check.mime, upsert: false });
    if (uploaded.error) {
      console.error('CMS upload failed', bucket, uploaded.error.message);
      return { error: errorTexts.upload_failed, values: {} };
    }
    fd.set(f.name, mediaPath(bucket, objectName));
  }

  const parsed = parseForm(def.fields, fd, def.crossCheck);
  if (!parsed.ok) {
    return { error: 'Please correct the highlighted fields.', fieldErrors: parsed.errors, values: parsed.values };
  }

  const saved = await client.rpc('cms_save', { p_table: def.table, p_id: id, p_data: parsed.data });
  if (saved.error) {
    console.error('CMS save failed', def.table, saved.error.code, saved.error.message);
    return { error: errorTexts[classifyError(saved.error.message)], values: parsed.values };
  }
  const recordId = saved.data as string;

  let notice = 'saved';
  let errorCode: string | null = null;
  if (intent === 'submit') {
    const sent = await client.rpc('cms_transition', {
      p_table: def.table,
      p_id: recordId,
      p_action: 'submit',
      p_reason: null,
    });
    if (sent.error) {
      console.error('CMS submit failed', def.table, sent.error.code, sent.error.message);
      notice = 'saved_not_submitted';
      errorCode = classifyError(sent.error.message);
    } else {
      notice = 'submitted';
    }
  }

  revalidateFor(def, returnTo);
  const params = new URLSearchParams({ notice });
  if (errorCode) params.set('error', errorCode);
  redirect(`${returnTo}?${params.toString()}`);
}

export async function transitionRecord(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = listQuery(fd);
  const back = (extra: Record<string, string>): never => {
    for (const [k, v] of Object.entries(extra)) params.set(k, v);
    redirect(`${returnTo}?${params.toString()}`);
  };

  const def = getModule(fd.get('module'));
  const id = fd.get('id');
  const action = fd.get('action');
  if (!def || typeof id !== 'string' || !isUuid(id) || !isAction(action)) return back({ error: 'failed' });

  const reasonRaw = fd.get('reason');
  const reason = typeof reasonRaw === 'string' ? reasonRaw.trim().slice(0, 2000) : null;

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('cms_transition', {
    p_table: def.table,
    p_id: id,
    p_action: action,
    p_reason: reason || null,
  });
  if (result.error) {
    console.error('CMS transition failed', def.table, action, result.error.code, result.error.message);
    return back({ error: classifyError(result.error.message) });
  }

  revalidateFor(def, returnTo);
  return back({ notice: actionMeta[action].notice });
}

// ---------------------------------------------------------------- homepage section settings
function backWith(returnTo: string, params: URLSearchParams, extra: Record<string, string>): never {
  for (const [k, v] of Object.entries(extra)) params.set(k, v);
  redirect(`${returnTo}?${params.toString()}`);
}

/** Show or hide a homepage section. Only the on/off switch changes, so a published section stays published. */
export async function setSectionSetting(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const id = fd.get('id');
  const value = fd.get('value');
  if (!def?.keyed?.toggle || typeof id !== 'string' || !isUuid(id) || (value !== 'true' && value !== 'false')) {
    backWith(returnTo, params, { error: 'failed' });
  }

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('cms_save', { p_table: def.table, p_id: id, p_data: { enabled: value === 'true' } });
  if (result.error) {
    console.error('CMS toggle failed', def.table, result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: value === 'true' ? 'shown' : 'hidden' });
}

/** Move a homepage section up or down. The swap happens in one database transaction. */
export async function moveSection(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const id = fd.get('id');
  const direction = fd.get('direction');
  if (!def?.keyed?.reorder || typeof id !== 'string' || !isUuid(id) || (direction !== 'up' && direction !== 'down')) {
    backWith(returnTo, params, { error: 'failed' });
  }

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('homepage_move_section', { p_id: id, p_direction: direction });
  if (result.error) {
    console.error('CMS move failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'reordered' });
}

// ---------------------------------------------------------------- official committees
/** Save which committees an official belongs to. The database checks rights and the item's status. */
export async function setOfficialCommittees(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const id = fd.get('id');
  if (!def || def.key !== 'officials' || typeof id !== 'string' || !isUuid(id)) {
    backWith(returnTo, params, { error: 'failed' });
  }
  const committees = fd.getAll('committee').filter((v): v is string => typeof v === 'string' && isUuid(v)).slice(0, 50);

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('set_official_committees', { p_official: id, p_committees: committees });
  if (result.error) {
    console.error('CMS committees failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'committees' });
}

// ---------------------------------------------------------------- service requirements
/** Replace a service's requirement list. One line per requirement, in order. */
export async function setServiceRequirements(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const id = fd.get('id');
  if (!def || def.key !== 'services' || typeof id !== 'string' || !isUuid(id)) {
    backWith(returnTo, params, { error: 'failed' });
  }
  const raw = fd.get('items');
  const items = typeof raw === 'string'
    ? raw.replace(/\u0000/g, '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
    : [];
  if (items.length > 30 || items.some((x) => x.length > 300)) backWith(returnTo, params, { error: 'invalid' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('set_service_requirements', { p_service: id, p_items: items });
  if (result.error) {
    console.error('CMS requirements failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'requirements' });
}

// ---------------------------------------------------------------- project updates
/** Post a progress update of a project (approvers only; published when saved). */
export async function saveProjectUpdate(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const projectId = fd.get('id');
  if (!def || def.key !== 'projects' || typeof projectId !== 'string' || !isUuid(projectId)) backWith(returnTo, params, { error: 'failed' });
  const title = fd.get('title');
  const body = fd.get('body');
  const progressRaw = fd.get('progress');
  const progress = typeof progressRaw === 'string' && progressRaw.trim() !== '' ? Number(progressRaw) : null;
  if (typeof title !== 'string' || title.trim() === '') backWith(returnTo, params, { error: 'invalid' });
  if (progress !== null && (!Number.isInteger(progress) || progress < 0 || progress > 100)) backWith(returnTo, params, { error: 'invalid' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('save_project_update', {
    p_project: projectId,
    p_id: null,
    p_title: title.replace(/\u0000/g, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200),
    p_body: typeof body === 'string' ? body.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').slice(0, 4000) : '',
    p_progress: progress,
  });
  if (result.error) {
    console.error('CMS project update failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'update_saved' });
}

/** Remove a progress update (approvers only). */
export async function deleteProjectUpdate(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const def = getModule(fd.get('module'));
  const updateId = fd.get('updateId');
  if (!def || def.key !== 'projects' || typeof updateId !== 'string' || !isUuid(updateId)) backWith(returnTo, params, { error: 'failed' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('delete_project_update', { p_id: updateId });
  if (result.error) {
    console.error('CMS project update delete failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'update_removed' });
}

// ---------------------------------------------------------------- tournament engine
function tournamentParams(fd: FormData) {
  const def = getModule(fd.get('module'));
  const returnTo = safeReturnTo(fd.get('returnTo'));
  const tournamentId = fd.get('id');
  return { def, returnTo, tournamentId: typeof tournamentId === 'string' && isUuid(tournamentId) ? tournamentId : null };
}

/** Add or rename a team, with its seed (1 is the strongest). */
export async function saveTournamentTeam(fd: FormData): Promise<void> {
  const { def, returnTo, tournamentId } = tournamentParams(fd);
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  if (!def || def.key !== 'tournaments' || !tournamentId) backWith(returnTo, params, { error: 'failed' });
  const teamRaw = fd.get('teamId');
  const teamId = typeof teamRaw === 'string' && isUuid(teamRaw) ? teamRaw : null;
  const name = fd.get('name');
  const seedRaw = fd.get('seed');
  const seed = typeof seedRaw === 'string' && seedRaw.trim() !== '' ? Number(seedRaw) : null;
  if (typeof name !== 'string' || name.trim() === '') backWith(returnTo, params, { error: 'invalid' });
  if (seed !== null && (!Number.isInteger(seed) || seed < 1 || seed > 999)) backWith(returnTo, params, { error: 'invalid' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('tournament_team_save', {
    p_tournament: tournamentId, p_team: teamId, p_name: name.replace(/\u0000/g, '').slice(0, 100), p_seed: seed,
  });
  if (result.error) {
    console.error('CMS team save failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'team_saved' });
}

/** Add a player to a team. The private contact is kept for staff only. */
export async function saveTournamentPlayer(fd: FormData): Promise<void> {
  const { def, returnTo, tournamentId } = tournamentParams(fd);
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const teamRaw = fd.get('teamId');
  if (!def || def.key !== 'tournaments' || !tournamentId || typeof teamRaw !== 'string' || !isUuid(teamRaw)) {
    backWith(returnTo, params, { error: 'failed' });
  }
  const name = fd.get('displayName');
  const contact = fd.get('privateContact');
  if (typeof name !== 'string' || name.trim() === '') backWith(returnTo, params, { error: 'invalid' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('tournament_player_save', {
    p_tournament: tournamentId,
    p_team: teamRaw,
    p_id: null,
    p_display_name: name.replace(/\u0000/g, '').slice(0, 100),
    p_private_contact: typeof contact === 'string' ? contact.replace(/\u0000/g, '').slice(0, 120) : null,
  });
  if (result.error) {
    console.error('CMS player save failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'player_saved' });
}

/** Build the bracket (or round robin schedule) from the teams. Locks teams and players. */
export async function generateTournamentBracket(fd: FormData): Promise<void> {
  const { def, returnTo, tournamentId } = tournamentParams(fd);
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  if (!def || def.key !== 'tournaments' || !tournamentId) backWith(returnTo, params, { error: 'failed' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('tournament_generate_bracket', { p_tournament: tournamentId });
  if (result.error) {
    console.error('CMS bracket failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'bracket_created' });
}

/** Record a score, or correct a recorded one (a reason is then required). */
export async function recordTournamentResult(fd: FormData): Promise<void> {
  const { def, returnTo, tournamentId } = tournamentParams(fd);
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const matchRaw = fd.get('matchId');
  if (!def || def.key !== 'tournaments' || !tournamentId || typeof matchRaw !== 'string' || !isUuid(matchRaw)) {
    backWith(returnTo, params, { error: 'failed' });
  }
  const a = fd.get('scoreA');
  const b = fd.get('scoreB');
  if (typeof a !== 'string' || typeof b !== 'string' || !/^\d{1,3}$/.test(a) || !/^\d{1,3}$/.test(b)) {
    backWith(returnTo, params, { error: 'scores' });
  }
  const reasonRaw = fd.get('reason');
  const reason = typeof reasonRaw === 'string' ? reasonRaw.replace(/\u0000/g, '').trim().slice(0, 2000) : '';

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('tournament_record_result', {
    p_match: matchRaw, p_score_a: Number(a), p_score_b: Number(b), p_reason: reason || null,
  });
  if (result.error) {
    console.error('CMS result failed', result.error.code, result.error.message);
    backWith(returnTo, params, { error: classifyError(result.error.message) });
  }
  revalidateFor(def, returnTo);
  backWith(returnTo, params, { notice: 'result_saved' });
}

// ---------------------------------------------------------------- contact inquiries
const INQUIRY_STATUS_VALUES = ['new', 'in_progress', 'resolved', 'archived'];

/** Change an inquiry's status. Personal details are never written to logs. */
export async function setInquiryStatus(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = listQuery(fd);
  const id = fd.get('id');
  const status = fd.get('status');
  if (typeof id !== 'string' || !isUuid(id) || typeof status !== 'string' || !INQUIRY_STATUS_VALUES.includes(status)) {
    params.set('error', 'invalid');
    redirect(`${returnTo}?${params.toString()}`);
  }
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('set_inquiry_status', { p_id: id, p_status: status });
  if (result.error) {
    console.error('Inquiry status failed', result.error.code);
    params.set('error', classifyError(result.error.message));
    redirect(`${returnTo}?${params.toString()}`);
  }
  params.set('notice', 'inquiry_updated');
  params.set('view', id);
  redirect(`${returnTo}?${params.toString()}`);
}

/** Delete an inquiry. Only archived inquiries can be deleted (the database enforces this). */
export async function deleteInquiry(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const id = fd.get('id');
  if (typeof id !== 'string' || !isUuid(id)) {
    params.set('error', 'invalid');
    redirect(`${returnTo}?${params.toString()}`);
  }
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('delete_inquiry', { p_id: id });
  if (result.error) {
    console.error('Inquiry delete failed', result.error.code);
    params.set('error', classifyError(result.error.message));
    redirect(`${returnTo}?${params.toString()}`);
  }
  params.set('notice', 'inquiry_deleted');
  redirect(`${returnTo}?${params.toString()}`);
}

// ---------------------------------------------------------------- notifications
/** Mark the signed-in user's notifications as read (the database only touches that user's rows). */
export async function markNotificationsRead(fd: FormData): Promise<void> {
  const returnTo = safeReturnTo(fd.get('returnTo'));
  if (!returnTo) redirect('/admin/login');
  const params = new URLSearchParams();
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');
  const result = await client.rpc('mark_notifications_read', { p_ids: null });
  if (result.error) {
    console.error('Mark read failed', result.error.code);
    backWith(returnTo, params, { error: 'failed' });
  }
  backWith(returnTo, params, { notice: 'notifications_read' });
}
