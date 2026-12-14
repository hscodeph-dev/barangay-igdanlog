import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { ClearLogsDialog } from '@/components/cms/clear-logs-dialog';
import { parseDayRange } from '@/lib/activity/range';
import { actionLabel, describeDetails } from '@/lib/activity/describe';
import type { CmsModuleDef } from '@/lib/cms/registry';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const PAGE = 25;
const WHEN = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'medium' });

type Row = {
  id: string; created_at: string; actor_name: string; actor_role: string | null; action: string;
  target_name: string; details: unknown; total: number;
};

// Activity Logs (Super Admin only): date filter, export, clearing with confirmation, and pagination.
export async function ActivityLogsPanel({ def, returnTo, searchParams }: { def: CmsModuleDef; returnTo: string; searchParams: Params }) {
  const start = one(searchParams.start) ?? '';
  const end = one(searchParams.end) ?? '';
  const range = parseDayRange(start, end);
  const page = Math.max(1, Math.min(10000, Number.parseInt(one(searchParams.page) ?? '1', 10) || 1));
  const cleared = one(searchParams.cleared);
  const filterQs = new URLSearchParams();
  if (start) filterQs.set('start', start);
  if (end) filterQs.set('end', end);
  const exportHref = `/admin/activity/export${filterQs.toString() ? `?${filterQs.toString()}` : ''}`;

  const client = await createClient();
  const list = range.error ? null : await client.rpc('admin_activity_list', {
    p_from: range.from, p_to: range.to, p_offset: (page - 1) * PAGE, p_limit: PAGE,
  });
  const denied = list?.error && /not authorized/i.test(list.error.message);

  const rows = ((list?.data ?? []) as Row[]);
  const total = Number(rows[0]?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const pageHref = (p: number) => {
    const qs = new URLSearchParams(filterQs);
    if (p > 1) qs.set('page', String(p));
    return qs.toString() ? `${returnTo}?${qs.toString()}` : returnTo;
  };

  return (
    <>
      <div className="d15-greeting"><div><h1>{def.title}</h1><p>Who did what, and when. Times are Philippine Time. Clearing is limited to the Super Admin.</p></div></div>
      <Notice searchParams={searchParams} />
      {cleared !== undefined ? (
        <p className="cm-alert cm-alert-ok" role="status">Cleared {Number(cleared).toLocaleString('en-PH')} record{cleared === '1' ? '' : 's'}. A record of this clear was kept in the protected audit.</p>
      ) : null}

      <section className="d15-panel al-panel">
        <form method="get" action={returnTo} className="al-bar" role="search">
          <div className="al-field"><label htmlFor="al-start">Start date</label><input id="al-start" name="start" type="date" defaultValue={start} /></div>
          <div className="al-field"><label htmlFor="al-end">End date</label><input id="al-end" name="end" type="date" defaultValue={end} /></div>
          <button type="submit" className="al-btn al-btn-apply">Apply Filter</button>
          <Link href={returnTo} className="al-btn al-btn-clear">Clear Filter</Link>
          <a href={exportHref} className="al-btn al-btn-export">Export Logs</a>
          <ClearLogsDialog start={start} end={end} hasRange={Boolean(start || end)} />
        </form>
        {range.error ? <p className="cm-alert cm-alert-error" role="alert">{range.error}</p> : null}
        <p className="cm-row-note">
          {start || end ? `Showing records from ${start || 'the beginning'} to ${end || 'today'} (inclusive).` : 'Showing all records you are allowed to see.'}
        </p>
      </section>

      {denied ? (
        <CmsState variant="unauthorized" text="Only the Super Admin, signed in with two-step verification, can view the activity log." backHref={returnTo} />
      ) : list?.error ? (
        <CmsState variant="error" backHref={returnTo} />
      ) : rows.length === 0 ? (
        <CmsState variant="empty" text={start || end ? 'No activity was recorded on the selected dates.' : 'There is no activity recorded yet.'} />
      ) : (
        <section className="d15-panel cm-list">
          <div className="cm-table-wrap">
            <table className="cm-table">
              <caption className="cm-sr">Activity log</caption>
              <thead><tr><th scope="col">Date and time (PHT)</th><th scope="col">User</th><th scope="col">Role</th><th scope="col">Action</th><th scope="col">Description</th><th scope="col">Account affected</th><th scope="col">IP address</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="Date and time">{WHEN.format(new Date(r.created_at))}</td>
                    <td data-label="User">{r.actor_name || 'System'}</td>
                    <td data-label="Role">{r.actor_role ?? '-'}</td>
                    <td data-label="Action">{actionLabel(r.action)}</td>
                    <td data-label="Description">{describeDetails(r.details) || '-'}</td>
                    <td data-label="Account affected">{r.target_name || '-'}</td>
                    <td data-label="IP address"><span className="cm-row-note">Not recorded</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="cm-pagination" aria-label="Pagination">
            <p>Page {page} of {pages} ({total.toLocaleString('en-PH')} records)</p>
            <div>
              {page > 1 ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={pageHref(page - 1)} rel="prev">Previous</Link> : null}
              {page < pages ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={pageHref(page + 1)} rel="next">Next</Link> : null}
            </div>
          </nav>
        </section>
      )}
    </>
  );
}
