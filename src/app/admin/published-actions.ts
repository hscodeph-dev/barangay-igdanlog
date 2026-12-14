'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { classifyError } from '@/lib/cms/messages';

// Publish the selected content in one step. The database runs each item through the normal rules
// (submit, approve, publish) and reports the result for each one. Nothing is published without them.
const PAGE = /^\/admin\/dashboard\/[a-z0-9-]+$/;
const TABLE = /^[a-z_]{2,40}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ['draft', 'pending_review', 'approved', 'rejected', 'all'];

export async function publishContentBatch(fd: FormData): Promise<void> {
  const returnTo = typeof fd.get('returnTo') === 'string' ? (fd.get('returnTo') as string) : '';
  if (!PAGE.test(returnTo)) redirect('/admin/login');
  const status = typeof fd.get('status') === 'string' && STATUSES.includes(fd.get('status') as string) ? (fd.get('status') as string) : 'draft';
  const back = (extra: Record<string, string>) => {
    const qs = new URLSearchParams({ status, ...extra });
    redirect(`${returnTo}?${qs.toString()}`);
  };

  const items = fd.getAll('item')
    .map((v) => (typeof v === 'string' ? v : ''))
    .map((v) => v.split('|'))
    .filter((p) => p.length === 2 && TABLE.test(p[0]) && UUID.test(p[1]))
    .map(([table, id]) => ({ table, id }))
    .slice(0, 200);
  if (items.length === 0) back({ error: 'invalid' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('publish_content_batch', { p_items: items });
  if (result.error) {
    console.error('Batch publish failed', result.error.code);
    back({ error: classifyError(result.error.message) });
  }
  const rows = (result.data ?? []) as { ok: boolean; error: string | null }[];
  const done = rows.filter((r) => r.ok).length;
  const failed = rows.length - done;
  const firstWhy = rows.find((r) => !r.ok && r.error)?.error ?? '';
  back({ done: String(done), failed: String(failed), why: firstWhy.slice(0, 220) });
}
