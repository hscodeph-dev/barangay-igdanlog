'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { classifyError } from '@/lib/cms/messages';
import { parseDayRange } from '@/lib/activity/range';

// Clearing the activity log. The database checks the caller (Super Admin, MFA) and the confirmation word.
// This action only passes on the dates the administrator selected; it never clears on its own.
const BASE = '/admin/dashboard/activity-logs';

export async function clearActivityLogs(fd: FormData): Promise<void> {
  const start = typeof fd.get('start') === 'string' ? (fd.get('start') as string) : '';
  const end = typeof fd.get('end') === 'string' ? (fd.get('end') as string) : '';
  const confirm = typeof fd.get('confirm') === 'string' ? (fd.get('confirm') as string).trim() : '';
  const range = parseDayRange(start, end);
  const filterQs = new URLSearchParams();
  if (start) filterQs.set('start', start);
  if (end) filterQs.set('end', end);
  const back = (extra: Record<string, string>) => {
    const qs = new URLSearchParams(filterQs);
    for (const [k, v] of Object.entries(extra)) qs.set(k, v);
    redirect(`${BASE}?${qs.toString()}`);
  };
  if (range.error) back({ error: 'range' });

  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/admin/login');

  const result = await client.rpc('admin_clear_activity', { p_from: range.from, p_to: range.to, p_confirm: confirm });
  if (result.error) {
    console.error('Clear activity failed', result.error.code);
    back({ error: classifyError(result.error.message) });
  }
  back({ notice: 'logs_cleared', cleared: String(result.data ?? 0) });
}
