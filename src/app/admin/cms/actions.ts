"use server";
import { revalidatePath } from 'next/cache';
import { cmsAccess } from '@/lib/cms/permissions';
import { adminDb } from '@/lib/cms/admin-client';
import { getModule, statuses } from '@/lib/cms/modules';

export type CmsResult = { ok: boolean; message: string };

const isUUID = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);

const boolFields = new Set(['is_pinned', 'is_featured', 'featured', 'enabled']);
const numberFields = new Set(['progress_percent', 'display_order']);

function validateField(key: string, value: string) {
  if (value.length > 10000) throw new Error('Field too long');
  if (key === 'slug' && !/^[a-z0-9-]{2,120}$/.test(value))
    throw new Error('Slug must be lowercase letters, numbers and hyphens');
  if (
    key.endsWith('_path') &&
    value &&
    !(/^\/(images|documents)\/[a-zA-Z0-9_./-]+$/.test(value) && !value.includes('..'))
  )
    throw new Error('Invalid file path');
  if (key === 'video_url' && value) {
    const u = new URL(value);
    if (
      u.protocol !== 'https:' ||
      !['youtube.com', 'www.youtube.com', 'youtu.be', 'www.facebook.com', 'facebook.com'].includes(u.hostname)
    )
      throw new Error('Only YouTube/Facebook links are allowed');
  }
  if (key === 'progress_percent' && (Number(value) < 0 || Number(value) > 100))
    throw new Error('Progress must be 0–100');
}

export async function saveCmsRecord(form: FormData): Promise<CmsResult> {
  try {
    const cmsModule = getModule(String(form.get('module') || ''));
    if (!cmsModule) throw new Error('Unknown module');

    const access = await cmsAccess(cmsModule, 'write');
    const id = String(form.get('id') || '');
    if (id && !isUUID(id)) throw new Error('Invalid record');

    const requestedStatus = String(form.get('status') || 'draft');
    if (!statuses.includes(requestedStatus as (typeof statuses)[number]))
      throw new Error('Invalid status');

    const db = adminDb();
    let existing: Record<string, unknown> | null = null;

    if (id) {
      const { data, error } = await db
        .from(cmsModule.table)
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error || !data) throw new Error('Record not found');
      const row = data as Record<string, unknown>;
      existing = row;
      if (!access.canPublish && row.created_by !== access.user.id)
        throw new Error('Only your own records may be edited');
    }

    const payload: Record<string, unknown> = {};
    for (const key of cmsModule.fields) {
      const raw = form.get(key);
      if (raw === null) continue;
      const value = String(raw).trim();
      validateField(key, value);
      payload[key] = boolFields.has(key)
        ? value === 'true'
        : numberFields.has(key)
          ? Number(value || 0)
          : value || null;
    }
    for (const required of cmsModule.required) {
      if (!payload[required] && !existing?.[required]) throw new Error(`${required} is required`);
    }

    if (!access.canPublish) {
      if (requestedStatus !== 'draft' && requestedStatus !== 'pending_review')
        throw new Error('Submit for review instead');
      payload.publication_status = requestedStatus;
    } else {
      if (['published', 'approved'].includes(requestedStatus) && !id)
        throw new Error('Save a draft before publishing');
      payload.publication_status = requestedStatus;
      if (requestedStatus === 'published' && id && existing?.created_by === access.user.id)
        throw new Error('Self-approval is prohibited');
      if (['approved', 'published'].includes(requestedStatus)) {
        payload.reviewed_by = access.user.id;
        payload.reviewed_at = new Date().toISOString();
      }
    }

    if (!id && ['announcements', 'news', 'sk_content'].includes(cmsModule.table))
      payload.created_by = access.user.id;

    // Only columns known to exist may be submitted; do not add unsupported metadata columns.
    if (!['announcements', 'news', 'sk_content'].includes(cmsModule.table)) {
      delete payload.created_by;
      delete payload.reviewed_by;
      delete payload.reviewed_at;
    }

    const result = id
      ? await db.from(cmsModule.table).update(payload).eq('id', id).select('id').single()
      : await db.from(cmsModule.table).insert(payload).select('id').single();
    if (result.error) throw new Error(result.error.message);

    await db.from('activity_logs').insert({
      actor_id: access.user.id,
      action: id ? 'cms.update' : 'cms.create',
      target_id: result.data.id,
      details: { module: cmsModule.key, status: requestedStatus },
    });

    revalidatePath('/');
    revalidatePath('/admin/cms');
    return { ok: true, message: 'Saved successfully. Public pages display only published content.' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Unable to save' };
  }
}

export async function archiveCmsRecord(moduleKey: string, id: string): Promise<CmsResult> {
  try {
    const cmsModule = getModule(moduleKey);
    if (!cmsModule || !isUUID(id)) throw new Error('Invalid record');

    const access = await cmsAccess(cmsModule, 'publish');
    const db = adminDb();
    const { error } = await db
      .from(cmsModule.table)
      .update({ publication_status: 'archived' })
      .eq('id', id);
    if (error) throw new Error(error.message);

    await db.from('activity_logs').insert({
      actor_id: access.user.id,
      action: 'cms.archive',
      target_id: id,
      details: { module: cmsModule.key },
    });

    revalidatePath('/admin/cms');
    revalidatePath('/');
    return { ok: true, message: 'Record archived' };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Unable to archive' };
  }
}