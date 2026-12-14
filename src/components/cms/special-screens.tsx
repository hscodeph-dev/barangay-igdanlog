import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { CmsForm } from '@/components/cms/cms-form';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { SubmitButton } from '@/components/cms/submit-button';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { StatusBadge } from '@/components/cms/status-badge';
import { fmtDateTime } from '@/components/cms/format';
import { deleteInquiry, saveRecord, setInquiryStatus, transitionRecord } from '@/app/admin/cms-actions';
import { loadCaps, escapeLike, PAGE_SIZE } from '@/lib/cms/data';
import { toFormValue, isUuid } from '@/lib/cms/forms';
import { SINGLETON_ID, type CmsModuleDef } from '@/lib/cms/registry';
import { actionMeta, isStatus, simpleRowActions, type CmsStatus } from '@/lib/cms/workflow';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Header({ title, description }: { title: string; description: string }) {
  return (
    <div className="d15-greeting">
      <div><h1>{title}</h1><p>{description}</p></div>
    </div>
  );
}

/** The single contact information record: edit as a draft, then publish. */
export async function SingletonPanel({ def, returnTo, backHref, searchParams }: { def: CmsModuleDef; returnTo: string; backHref: string; searchParams: Params }) {
  const client = await createClient();
  const { caps, setupMissing } = await loadCaps(client, def);
  if (setupMissing) return (<><Header title={def.title} description={def.description} /><CmsState variant="setup" backHref={backHref} /></>);
  if (!caps.draft && !caps.approve) return (<><Header title={def.title} description={def.description} /><CmsState variant="unauthorized" backHref={backHref} /></>);

  const { data: row } = await client.from(def.table).select('*').limit(1).maybeSingle();
  const record = (row ?? {}) as Record<string, unknown>;
  const status = (isStatus(record.publication_status) ? record.publication_status : 'draft') as CmsStatus;
  const initial: Record<string, string> = {};
  for (const f of def.fields) initial[f.name] = toFormValue(f, record[f.name]);
  const actions = simpleRowActions(status, caps);

  return (
    <>
      <Header title={def.title} description={def.description} />
      <Notice searchParams={searchParams} />
      <section className="d15-panel">
        <div className="cm-view-head">
          <h2>Current status</h2>
          <StatusBadge status={status} />
        </div>
        <p className="cm-row-note">Changes are saved as a draft. Visitors see the contact page only after you publish.</p>
        <div className="cm-actions">
          {actions.map((a) => (
            <ConfirmAction
              key={a}
              action={transitionRecord}
              fields={{ module: def.key, id: SINGLETON_ID, action: a, returnTo }}
              label={actionMeta[a].label}
              tone={actionMeta[a].tone}
              confirm={actionMeta[a].confirm}
              needsReason={actionMeta[a].needsReason}
            />
          ))}
        </div>
      </section>
      <section className="d15-panel">
        <CmsForm action={saveRecord} moduleKey={def.key} recordId={null} returnTo={returnTo} fields={def.fields} categories={[]} initial={initial} canSubmit={false} />
      </section>
    </>
  );
}

const inquiryBadge: Record<string, string> = { new: 'cm-badge-approved', in_progress: 'cm-badge-pending_review', resolved: 'cm-badge-published', archived: 'cm-badge-archived' };
const inquiryLabel: Record<string, string> = { new: 'New', in_progress: 'In progress', resolved: 'Resolved', archived: 'Archived' };

/** Contact inquiries: list, search and status filter, and one inquiry at a time. Visible with the inquiry permission. */
export async function InquiriesPanel({ def, returnTo, backHref, searchParams }: { def: CmsModuleDef; returnTo: string; backHref: string; searchParams: Params }) {
  const client = await createClient();
  const { data: visible, error: visibleError } = await client.rpc('inquiries_visible');
  if (visibleError || visible !== true) {
    return (<><Header title={def.title} description={def.description} /><CmsState variant="unauthorized" text="Only people who handle public inquiries can read them." backHref={backHref} /></>);
  }

  const viewId = one(searchParams.view);
  if (viewId !== undefined && isUuid(viewId)) {
    const { data } = await client
      .from('contact_inquiries')
      .select('id,full_name,email,contact_number,subject,message,status,created_at')
      .eq('id', viewId)
      .maybeSingle();
    if (!data) {
      return (<><Header title={def.title} description={def.description} /><CmsState variant="empty" text="This inquiry was not found." backHref={returnTo} /></>);
    }
    const status = String(data.status);
    const next = (['in_progress', 'resolved', 'archived'] as const).filter((s) => s !== status);
    return (
      <>
        <Header title={`Inquiry: ${String(data.subject)}`} description="Read the message, then mark it in progress or resolved. Archive it before deleting." />
        <Notice searchParams={searchParams} />
        <section className="d15-panel cm-view">
          <div className="cm-view-head">
            <h2>{String(data.full_name)}</h2>
            <span className={`cm-badge ${inquiryBadge[status] ?? ''}`}>{inquiryLabel[status] ?? status}</span>
          </div>
          <dl className="cm-dl">
            <div><dt>Email</dt><dd><a className="cm-link" href={`mailto:${String(data.email)}?subject=${encodeURIComponent(`Re: ${String(data.subject)}`)}`}>{String(data.email)}</a></dd></div>
            <div><dt>Phone</dt><dd>{data.contact_number ? String(data.contact_number) : '-'}</dd></div>
            <div><dt>Received</dt><dd>{fmtDateTime(String(data.created_at))}</dd></div>
            <div className="cm-dl-wide"><dt>Message</dt><dd>{String(data.message)}</dd></div>
          </dl>
          <div className="cm-actions cm-view-actions">
            <Link className="cm-btn cm-btn-ghost" href={returnTo}>Back to the list</Link>
            {next.map((s) => (
              <form action={setInquiryStatus} key={s}>
                <input type="hidden" name="id" value={String(data.id)} />
                <input type="hidden" name="status" value={s} />
                <input type="hidden" name="returnTo" value={returnTo} />
                <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">
                  {s === 'in_progress' ? 'Mark in progress' : s === 'resolved' ? 'Mark resolved' : 'Archive'}
                </SubmitButton>
              </form>
            ))}
            {status === 'archived' ? (
              <ConfirmAction action={deleteInquiry} fields={{ id: String(data.id), returnTo }} label="Delete" tone="danger" confirm="Delete this inquiry permanently? This cannot be undone." />
            ) : null}
          </div>
        </section>
      </>
    );
  }

  const q = (one(searchParams.q) ?? '').trim().slice(0, 80);
  const statusParam = one(searchParams.status) ?? '';
  const status = ['new', 'in_progress', 'resolved', 'archived'].includes(statusParam) ? statusParam : '';
  const page = Math.max(1, Math.min(10000, Number.parseInt(one(searchParams.page) ?? '1', 10) || 1));
  let query = client.from('contact_inquiries').select('id,full_name,subject,status,created_at', { count: 'exact' });
  if (status) query = query.eq('status', status);
  const safe = escapeLike(q);
  if (safe) query = query.or(`full_name.ilike.%${safe}%,subject.ilike.%${safe}%`);
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1);
  const rows = (data ?? []) as { id: string; full_name: string; subject: string; status: string; created_at: string }[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `${returnTo}?${qs}` : returnTo;
  };

  return (
    <>
      <Header title={def.title} description={def.description} />
      <Notice searchParams={searchParams} />
      <section className="d15-panel cm-list">
        <form method="get" action={returnTo} className="cm-toolbar" role="search">
          <div className="cm-toolbar-field"><label htmlFor="inq-q">Search by name or subject</label><input id="inq-q" name="q" type="search" defaultValue={q} maxLength={80} /></div>
          <div className="cm-toolbar-field"><label htmlFor="inq-status">Status</label>
            <select id="inq-status" name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {INQUIRY_STATUS_LIST.map((s) => <option key={s} value={s}>{inquiryLabel[s]}</option>)}
            </select>
          </div>
          <div className="cm-toolbar-buttons"><button type="submit" className="cm-btn cm-btn-primary">Filter</button></div>
        </form>
        {error ? <CmsState variant="error" backHref={backHref} /> : rows.length === 0 ? (
          <CmsState variant="empty" text={q || status ? 'No inquiries match the search or filter.' : 'No inquiries yet.'} />
        ) : (
          <>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-sr">Contact inquiries</caption>
                <thead><tr><th scope="col">Received</th><th scope="col">From</th><th scope="col">Subject</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Received">{fmtDateTime(r.created_at)}</td>
                      <td data-label="From">{r.full_name}</td>
                      <td data-label="Subject">{r.subject}</td>
                      <td data-label="Status"><span className={`cm-badge ${inquiryBadge[r.status] ?? ''}`}>{inquiryLabel[r.status] ?? r.status}</span></td>
                      <td data-label="Actions"><Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?view=${r.id}`}>View</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="cm-pagination" aria-label="Pagination">
              <p>Page {page} of {pages} ({count ?? 0} inquiries)</p>
              <div>
                {page > 1 ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page - 1)} rel="prev">Previous</Link> : null}
                {page < pages ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page + 1)} rel="next">Next</Link> : null}
              </div>
            </nav>
          </>
        )}
      </section>
    </>
  );
}

const INQUIRY_STATUS_LIST = ['new', 'in_progress', 'resolved', 'archived'] as const;
