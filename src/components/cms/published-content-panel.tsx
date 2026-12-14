import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { loadStaffNames } from '@/lib/cms/data';
import { getModule, listConfigOf, type CmsModuleDef } from '@/lib/cms/registry';
import { SOURCES } from '@/components/cms/approval-queue';
import { PublishBatchForm, type BatchItem } from '@/components/cms/publish-batch-form';
import { fmtDateTime } from '@/components/cms/format';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const FILTERS: [string, string][] = [['draft', 'Draft'], ['pending_review', 'Waiting for review'], ['approved', 'Approved, not yet published'], ['rejected', 'Returned'], ['all', 'All unpublished']];
const SK_KIND: Record<string, string> = { announcement: 'SK announcement', event: 'SK event', project: 'SK project', photo: 'SK photo' };

// Published Content: everything not yet published, across all modules, with one-step publishing.
export async function PublishedContentPanel({ def, returnTo, searchParams }: { def: CmsModuleDef; returnTo: string; searchParams: Params }) {
  const requested = one(searchParams.status) ?? 'draft';
  const status = FILTERS.some(([v]) => v === requested) ? requested : 'draft';
  const wanted = status === 'all' ? ['draft', 'pending_review', 'approved', 'rejected'] : [status];
  const client = await createClient();

  const rows: { key: string; type: string; title: string; status: string; created_by: string | null; updated: string; at: number }[] = [];
  for (const src of SOURCES) {
    const m = getModule(src.module);
    if (!m) continue;
    const titleCol = m.keyed?.titleColumn ?? listConfigOf(m).titleColumn;
    const cols: string = `id,${titleCol},publication_status,created_by,updated_at${m.table === 'sk_content' ? ',kind' : ''}`;
    const { data } = await client.from(m.table).select(cols).in('publication_status', wanted).order('updated_at', { ascending: false }).limit(60);
    for (const r of (data ?? []) as unknown as Record<string, unknown>[]) {
      const kind = typeof r.kind === 'string' ? r.kind : '';
      rows.push({
        key: `${m.table}|${String(r.id)}`,
        type: m.table === 'sk_content' ? SK_KIND[kind] ?? 'SK item' : src.label,
        title: String(r[titleCol] ?? '(untitled)'),
        status: String(r.publication_status),
        created_by: typeof r.created_by === 'string' ? r.created_by : null,
        updated: String(r.updated_at ?? ''),
        at: Date.parse(String(r.updated_at ?? '')) || 0,
      });
    }
  }
  rows.sort((a, b) => b.at - a.at);
  const shown = rows.slice(0, 300);
  const names = await loadStaffNames(client, shown.map((r) => r.created_by));
  const items: BatchItem[] = shown.map((r) => ({
    key: r.key, type: r.type, title: r.title, status: r.status,
    author: r.created_by ? names.get(r.created_by) ?? 'Staff member' : '-',
    updated: fmtDateTime(r.updated),
  }));

  const done = one(searchParams.done);
  const failed = one(searchParams.failed);
  const why = one(searchParams.why);
  const error = one(searchParams.error);

  return (
    <>
      <div className="d15-greeting"><div><h1>{def.title}</h1><p>{def.description}</p></div></div>
      {done !== undefined ? (
        <p className={`cm-alert ${Number(failed) > 0 ? 'cm-alert-error' : 'cm-alert-ok'}`} role="status">
          Published {done}. {Number(failed) > 0 ? `${failed} could not be published${why ? `: ${why}` : '.'}` : 'Nothing failed.'}
        </p>
      ) : null}
      {error ? <p className="cm-alert cm-alert-error" role="alert">Nothing was published. Please try again, or check that you can publish these items.</p> : null}

      <section className="d15-panel">
        <nav className="pc-filters" aria-label="Filter by status">
          {FILTERS.map(([v, label]) => (
            <Link key={v} href={`${returnTo}?status=${v}`} aria-current={v === status ? 'page' : undefined} className={v === status ? 'is-on' : undefined}>{label}</Link>
          ))}
        </nav>
        <p className="cm-row-note">Items are published in one step, through the normal checks. A Barangay Admin cannot publish their own draft; another reviewer must approve it. Items that cannot be published stay as they are.</p>
        {items.length === 0 ? (
          <p>Nothing to show for this filter.</p>
        ) : (
          <>
            {rows.length > shown.length ? <p className="cm-row-note">Showing the latest {shown.length} of {rows.length}.</p> : null}
            <PublishBatchForm items={items} returnTo={returnTo} status={status} />
          </>
        )}
      </section>
    </>
  );
}
