import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { parseDayRange, phtToday } from '@/lib/activity/range';
import { toCsv } from '@/lib/activity/csv';

// Download the activity log as CSV. Only the records matching the dates shown on the page are exported.
// The database checks the caller (Super Admin, MFA) and returns nothing for anyone else.
const MAX_ROWS = 5000;

export async function GET(req: NextRequest) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return new NextResponse('Sign in first.', { status: 401 });

  const url = new URL(req.url);
  const range = parseDayRange(url.searchParams.get('start'), url.searchParams.get('end'));
  if (range.error) return new NextResponse(range.error, { status: 400 });

  const result = await client.rpc('admin_activity_export', { p_from: range.from, p_to: range.to });
  if (result.error) return new NextResponse('You are not allowed to export the activity log.', { status: 403 });

  const rows = (result.data ?? []) as { created_at: string; actor_name: string; actor_role: string | null; action: string; target_name: string; details: string }[];
  if (rows.length > MAX_ROWS) {
    return new NextResponse(`Too many records (more than ${MAX_ROWS}). Choose a shorter date range and try again.`, { status: 422 });
  }

  const csv = toCsv(
    ['Date and time (PHT)', 'User', 'User role', 'Action', 'Description', 'Account affected', 'IP address'],
    rows.map((r) => [
      new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(r.created_at)),
      r.actor_name || 'System',
      r.actor_role ?? '',
      r.action,
      r.details && r.details !== '{}' ? r.details : '',
      r.target_name ?? '',
      'Not recorded',
    ]),
  );

  const name = range.from || range.to
    ? `activity-logs-${url.searchParams.get('start') || 'start'}-to-${url.searchParams.get('end') || phtToday()}.csv`
    : `activity-logs-${phtToday()}.csv`;

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
