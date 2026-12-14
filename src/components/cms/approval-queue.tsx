import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { SubmitButton } from '@/components/cms/submit-button';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { StatusBadge } from '@/components/cms/status-badge';
import { fmtDateTime } from '@/components/cms/format';
import { markNotificationsRead, transitionRecord } from '@/app/admin/cms-actions';
import { loadCaps, loadStaffNames } from '@/lib/cms/data';
import { getModule, listConfigOf, type CmsModuleDef } from '@/lib/cms/registry';
import { actionMeta, isStatus, type CmsStatus } from '@/lib/cms/workflow';

type Params = Record<string, string | string[] | undefined>;

/** The review modules that appear in the queue, with the name shown for their items. */
export const SOURCES: { module: string; label: string }[] = [
  { module: 'announcements', label: 'Announcement' }, { module: 'news', label: 'News' }, { module: 'events', label: 'Event' },
  { module: 'services', label: 'Service' }, { module: 'projects', label: 'Project' }, { module: 'programs', label: 'Program' },
  { module: 'gallery_photos', label: 'Photo' }, { module: 'gallery_videos', label: 'Video' }, { module: 'gallery_albums', label: 'Album' },
  { module: 'barangay_information', label: 'Barangay information' }, { module: 'officials', label: 'Official' },
  { module: 'facilities', label: 'Facility' }, { module: 'achievements', label: 'Achievement' },
  { module: 'population_statistics', label: 'Statistic' }, { module: 'service_forms', label: 'Document' },
  { module: 'sk_announcements', label: 'SK item' }, { module: 'tournaments', label: 'Tournament' },
];
const SK_KIND: Record<string, string> = { announcement: 'SK announcement', event: 'SK event', project: 'SK project', program: 'SK program', photo: 'SK photo', tournament: 'SK tournament' };
const VERB: Record<string, string> = { submit: 'Submitted', approve: 'Approved', publish: 'Published', reject: 'Rejected', archive: 'Archived', revert: 'Returned to draft', delete: 'Deleted' };

type Item = { id: string; title: string; status: CmsStatus; created_by: string | null; updated_at: string; typeLabel: string; def: CmsModuleDef; canApprove: boolean; canPublish: boolean };

export async function ApprovalQueue({ userId, returnTo, backHref, searchParams }: { userId: string; returnTo: string; backHref: string; searchParams: Params }) {
  const client = await createClient();
  const items: Item[] = [];
  let failed = false;

  for (const src of SOURCES) {
    const def = getModule(src.module);
    if (!def) continue;
    const titleCol = def.keyed?.titleColumn ?? listConfigOf(def).titleColumn;
    const cols: string = `id,${titleCol},publication_status,created_by,updated_at${def.table === 'sk_content' ? ',kind' : ''}`;
    const { data, error } = await client.from(def.table).select(cols)
      .in('publication_status', ['pending_review', 'approved'])
      .order('updated_at', { ascending: false }).limit(25);
    if (error) { failed = true; console.error('Queue load failed', def.table, error.code); continue; }
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    if (rows.length === 0) continue;
    const { caps } = await loadCaps(client, def);
    for (const r of rows) {
      const kind = typeof r.kind === 'string' ? r.kind : '';
      items.push({
        id: String(r.id),
        title: String(r[titleCol] ?? '(untitled)'),
        status: isStatus(r.publication_status) ? r.publication_status : 'pending_review',
        created_by: typeof r.created_by === 'string' ? r.created_by : null,
        updated_at: String(r.updated_at ?? ''),
        typeLabel: def.table === 'sk_content' ? SK_KIND[kind] ?? 'SK item' : src.label,
        def,
        canApprove: caps.approve,
        canPublish: caps.publish,
      });
    }
  }
  items.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  const names = await loadStaffNames(client, items.map((i) => i.created_by));

  const notifications = await client.from('notifications').select('id,title,body,created_at').is('read_at', null).order('created_at', { ascending: false }).limit(20);
  const unread = (notifications.data ?? []) as { id: string; title: string; body: string; created_at: string }[];
  const activity = await client.from('content_approvals').select('id,table_name,action,actor_id,reason,created_at').order('created_at', { ascending: false }).limit(30);
  const log = (activity.data ?? []) as { id: string; table_name: string; action: string; actor_id: string | null; reason: string | null; created_at: string }[];
  const actorNames = await loadStaffNames(client, log.map((l) => l.actor_id));

  return (
    <>
      <div className="d15-greeting"><div><h1>Content Approvals</h1><p>Items waiting for review or publication. You can approve or reject the work of other people. Your own work is approved by someone else.</p></div></div>
      <Notice searchParams={searchParams} />
      {failed ? <CmsState variant="error" backHref={backHref} /> : null}

      <section className="d15-panel cm-list" aria-labelledby="queue-title">
        <h2 id="queue-title">Waiting for you ({items.length})</h2>
        {items.length === 0 ? (
          <CmsState variant="empty" text="Nothing is waiting for review or publication right now." />
        ) : (
          <div className="cm-table-wrap">
            <table className="cm-table">
              <caption className="cm-sr">Items waiting</caption>
              <thead><tr><th scope="col">Type</th><th scope="col">Title</th><th scope="col">Author</th><th scope="col">Status</th><th scope="col">Last change</th><th scope="col">Actions</th></tr></thead>
              <tbody>
                {items.map((it) => {
                  const mine = it.created_by === userId;
                  const hidden = { module: it.def.key, id: it.id, returnTo };
                  return (
                    <tr key={`${it.def.table}-${it.id}`}>
                      <td data-label="Type">{it.typeLabel}</td>
                      <td data-label="Title">{it.title}</td>
                      <td data-label="Author">{mine ? 'You' : (it.created_by && names.get(it.created_by)) || 'Staff member'}</td>
                      <td data-label="Status"><StatusBadge status={it.status} /></td>
                      <td data-label="Last change">{fmtDateTime(it.updated_at)}</td>
                      <td data-label="Actions">
                        <div className="cm-actions">
                          {mine ? <small className="cm-row-note">Waiting for another reviewer</small> : null}
                          {!mine && it.status === 'pending_review' && it.canApprove ? (
                            <>
                              <ConfirmAction action={transitionRecord} fields={{ ...hidden, action: 'approve' }} label={actionMeta.approve.label} tone="primary" compact />
                              <ConfirmAction action={transitionRecord} fields={{ ...hidden, action: 'reject' }} label={actionMeta.reject.label} tone="danger" confirm={actionMeta.reject.confirm} needsReason compact />
                            </>
                          ) : null}
                          {!mine && it.status === 'approved' && it.canPublish ? (
                            <ConfirmAction action={transitionRecord} fields={{ ...hidden, action: 'publish' }} label={actionMeta.publish.label} tone="primary" confirm={actionMeta.publish.confirm} compact />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="cm-split">
        <section className="d15-panel" aria-labelledby="notif-title">
          <div className="cm-view-head">
            <h2 id="notif-title">Notifications ({unread.length})</h2>
            {unread.length > 0 ? (
              <form action={markNotificationsRead}>
                <input type="hidden" name="returnTo" value={returnTo} />
                <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="Saving...">Mark all as read</SubmitButton>
              </form>
            ) : null}
          </div>
          {unread.length === 0 ? <p>No unread notifications.</p> : (
            <ol className="cm-updates">
              {unread.map((n) => (<li key={n.id}><strong>{n.title}</strong><small>{fmtDateTime(n.created_at)}</small><p className="cm-prose">{n.body}</p></li>))}
            </ol>
          )}
        </section>

        <section className="d15-panel" aria-labelledby="activity-title">
          <h2 id="activity-title">Recent approval activity</h2>
          {log.length === 0 ? <p>No approval activity yet.</p> : (
            <ol className="cm-updates">
              {log.map((l) => (
                <li key={l.id}>
                  <strong>{VERB[l.action] ?? l.action}</strong> by {l.actor_id === userId ? 'you' : (l.actor_id && actorNames.get(l.actor_id)) || 'a staff member'}
                  <small>{fmtDateTime(l.created_at)}</small>
                  {l.reason ? <em>Reason: {l.reason}</em> : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
      <p className="cm-row-note">To open an item and edit it, use its screen in the sidebar. <Link className="cm-link" href={backHref}>Back to the dashboard</Link></p>
    </>
  );
}
