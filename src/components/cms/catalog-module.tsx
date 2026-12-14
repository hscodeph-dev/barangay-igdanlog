import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { CmsForm } from '@/components/cms/cms-form';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { saveRecord, transitionRecord } from '@/app/admin/cms-actions';
import { listCatalog, PAGE_SIZE } from '@/lib/cms/data';
import { isUuid } from '@/lib/cms/forms';
import type { CmsModuleDef } from '@/lib/cms/registry';
import { actionMeta, type CmsCaps } from '@/lib/cms/workflow';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** A simple list of categories. Creating, editing and deleting need the approve right (as the database requires). */
export async function CatalogModule({ def, returnTo, backHref, caps, searchParams }: { def: CmsModuleDef; returnTo: string; backHref: string; caps: CmsCaps; searchParams: Params }) {
  const client = await createClient();
  const canManage = caps.approve;
  const head = (
    <div className="d15-greeting">
      <div><h1>{def.title}</h1><p>{def.description}</p></div>
      {canManage && !one(searchParams.new) ? <Link href={`${returnTo}?new=1`} className="cm-btn cm-btn-primary">Add category</Link> : null}
    </div>
  );

  if (one(searchParams.new) === '1' || one(searchParams.edit)) {
    if (!canManage) return (<>{head}<CmsState variant="unauthorized" backHref={returnTo} /></>);
    const editId = one(searchParams.edit);
    let initial: Record<string, string> = {};
    if (editId) {
      if (!isUuid(editId)) return (<>{head}<CmsState variant="empty" text="This category was not found." backHref={returnTo} /></>);
      const { data } = await client.from(def.table).select('id,name,display_order').eq('id', editId).maybeSingle();
      if (!data) return (<>{head}<CmsState variant="empty" text="This category was not found." backHref={returnTo} /></>);
      initial = { name: String(data.name), display_order: String(data.display_order ?? 0) };
    }
    return (
      <>
        <div className="d15-greeting"><div><h1>{editId ? `Edit: ${initial.name}` : `New ${def.singular}`}</h1><p>{def.description}</p></div></div>
        <Notice searchParams={searchParams} />
        <section className="d15-panel">
          <CmsForm action={saveRecord} moduleKey={def.key} recordId={editId ?? null} returnTo={returnTo} fields={def.fields} categories={[]} initial={initial} canSubmit={false} />
        </section>
        <p><Link className="cm-link" href={returnTo}>Back to the list</Link></p>
      </>
    );
  }

  const q = (one(searchParams.q) ?? '').trim().slice(0, 80);
  const page = Math.max(1, Math.min(10000, Number.parseInt(one(searchParams.page) ?? '1', 10) || 1));
  const { rows, total, error } = await listCatalog(client, def, { q, page });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hrefFor = (p: number) => `${returnTo}?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`.replace(/\?$/, '');

  return (
    <>
      {head}
      <Notice searchParams={searchParams} />
      <section className="d15-panel cm-list">
        <form method="get" action={returnTo} className="cm-toolbar" role="search">
          <div className="cm-toolbar-field">
            <label htmlFor="cat-q">Search by name</label>
            <input id="cat-q" name="q" type="search" defaultValue={q} maxLength={80} />
          </div>
          <div className="cm-toolbar-buttons"><button type="submit" className="cm-btn cm-btn-primary">Filter</button></div>
        </form>
        {error ? <CmsState variant="error" backHref={backHref} /> : rows.length === 0 ? (
          <CmsState variant="empty" text={q ? 'No categories match the search.' : 'There are no categories yet.'} />
        ) : (
          <>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-sr">{def.title}</caption>
                <thead><tr><th scope="col">Name</th><th scope="col">Order</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Name"><strong>{r.name}</strong></td>
                      <td data-label="Order">{r.display_order ?? 0}</td>
                      <td data-label="Actions">
                        <div className="cm-actions">
                          {canManage ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?edit=${r.id}`}>Edit</Link> : null}
                          {canManage ? (
                            <ConfirmAction action={transitionRecord} fields={{ module: def.key, id: r.id, action: 'delete', returnTo }} label={actionMeta.delete.label} tone="danger" confirm="Delete this category? Content in it will have no category. This cannot be undone." compact />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="cm-pagination" aria-label="Pagination">
              <p>Page {page} of {pages} ({total} categories)</p>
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
