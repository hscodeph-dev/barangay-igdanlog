import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { CmsForm } from '@/components/cms/cms-form';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { SubmitButton } from '@/components/cms/submit-button';
import { HistoryPanel } from '@/components/cms/history-panel';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { StatusBadge } from '@/components/cms/status-badge';
import { fmtDateTime } from '@/components/cms/format';
import { moveSection, saveRecord, setSectionSetting, transitionRecord } from '@/app/admin/cms-actions';
import { loadCaps, loadHistory, loadStaffNames } from '@/lib/cms/data';
import { toFormValue } from '@/lib/cms/forms';
import type { CmsModuleDef, KeyedSection } from '@/lib/cms/registry';
import { actionMeta, rowPermissions, simpleRowActions, type CmsStatus } from '@/lib/cms/workflow';

type Params = Record<string, string | string[] | undefined>;
type Row = Record<string, unknown> & { id: string; section_key: string; publication_status: CmsStatus };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const text = (v: unknown) => (typeof v === 'string' ? v : '');
const paragraphs = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

function Header({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="d15-greeting">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

/**
 * One row per fixed section key (homepage sections or Barangay Information).
 * Reads and writes use the signed-in user's session; the database enforces the rules.
 */
export async function KeyedSections({
  def,
  userId,
  returnTo,
  backHref,
  searchParams,
}: {
  def: CmsModuleDef;
  userId: string;
  returnTo: string;
  backHref: string;
  searchParams: Params;
}) {
  const keyed = def.keyed!;
  const client = await createClient();
  const { caps, setupMissing } = await loadCaps(client, def);

  if (setupMissing) {
    return (<><Header title={def.title} description={def.description} /><CmsState variant="setup" backHref={backHref} /></>);
  }
  if (!caps.draft && !caps.approve) {
    return (<><Header title={def.title} description={def.description} /><CmsState variant="unauthorized" backHref={backHref} /></>);
  }

  const keys = keyed.sections.map((s) => s.key);
  const { data, error } = await client.from(def.table).select('*').in('section_key', keys);
  if (error) {
    console.error('Keyed section load failed', def.table, error.code);
    return (<><Header title={def.title} description={def.description} /><CmsState variant="error" backHref={backHref} /></>);
  }
  const rows = (data ?? []) as unknown as Row[];
  const byKey = new Map(rows.map((r) => [r.section_key, r]));
  const ordered = keyed.reorder
    ? [
        ...[...rows].sort((a, b) => Number(a.display_order ?? 0) - Number(b.display_order ?? 0)).map((r) => r.section_key),
        ...keys.filter((k) => !byKey.has(k)),
      ]
    : keys;
  const sectionOf = (k: string): KeyedSection => keyed.sections.find((s) => s.key === k)!;
  const ownerIds = rows.map((r) => (typeof r.created_by === 'string' ? r.created_by : null));
  const names = await loadStaffNames(client, ownerIds);

  const isReview = keyed.flow === 'review';
  const permsFor = (row: Row | undefined) => {
    if (!row) return { edit: caps.draft, actions: [] as ReturnType<typeof simpleRowActions> };
    if (isReview) {
      const p = rowPermissions(row.publication_status, typeof row.created_by === 'string' ? row.created_by : null, userId, caps);
      return { edit: p.edit, actions: p.actions };
    }
    return { edit: caps.draft, actions: simpleRowActions(row.publication_status, caps) };
  };

  // ---------------------------------------------------------------- edit or create
  const editKey = one(searchParams.edit);
  const newKey = one(searchParams.new);
  const openKey = keys.includes(editKey ?? '') ? editKey! : keys.includes(newKey ?? '') ? newKey! : null;
  if (openKey) {
    const row = byKey.get(openKey);
    const section = sectionOf(openKey);
    const perms = permsFor(row);
    if (!perms.edit) {
      return (
        <>
          <Header title={def.title} description={def.description} />
          <CmsState variant="unauthorized" text="You cannot change this section in its current status, or your role does not allow it." backHref={returnTo} />
        </>
      );
    }
    const fields = def.fields.map((f) => (f.name === 'section_key' ? { ...f, options: [{ value: openKey, label: section.label }] } : f));
    const initial: Record<string, string> = { section_key: openKey };
    for (const f of def.fields) if (row && f.name !== 'section_key') initial[f.name] = toFormValue(f, row[f.name]);
    const history = row ? await loadHistory(client, def, row.id) : [];
    const historyNames = await loadStaffNames(client, [
      row && typeof row.created_by === 'string' ? row.created_by : null,
      ...history.map((h) => h.actor_id),
    ]);
    return (
      <>
        <Header title={row ? `Edit: ${section.label}` : `New: ${section.label}`} description={section.hint} />
        <Notice searchParams={searchParams} />
        <div className="cm-split">
          <section className="d15-panel">
            <CmsForm
              action={saveRecord}
              moduleKey={def.key}
              recordId={row ? row.id : null}
              returnTo={returnTo}
              fields={fields}
              categories={[]}
              initial={initial}
              canSubmit={isReview && perms.actions.includes('submit')}
              rejectionReason={row && row.publication_status === 'rejected' && typeof row.rejection_reason === 'string' ? row.rejection_reason : null}
            />
          </section>
          {row ? (
            <HistoryPanel
              entries={history}
              names={historyNames}
              userId={userId}
              created={{ at: text(row.created_at), by: typeof row.created_by === 'string' ? row.created_by : null }}
            />
          ) : null}
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------- preview
  const previewKey = one(searchParams.preview);
  const previewRow = keys.includes(previewKey ?? '') ? byKey.get(previewKey!) : undefined;

  return (
    <>
      <Header title={def.title} description={def.description} />
      <Notice searchParams={searchParams} />

      {previewRow ? (
        <section className="d15-panel cm-view" aria-labelledby="preview-title">
          <div className="cm-view-head">
            <h2 id="preview-title">Preview: {sectionOf(previewRow.section_key).label}</h2>
            <StatusBadge status={previewRow.publication_status} />
          </div>
          <p className="cm-row-note">This is the draft text only. Visitors see it after it is published. Your site layout is not shown here.</p>
          <h3>{text(previewRow[keyed.titleColumn]) || '(no heading)'}</h3>
          {paragraphs(text(previewRow.body)).map((p, i) => (
            <p key={i} className="cm-prose">{p}</p>
          ))}
          {text(previewRow.image_path) ? <p className="cm-row-note">Image: {text(previewRow.image_path)}</p> : null}
          <p><Link className="cm-link" href={returnTo}>Close preview</Link></p>
        </section>
      ) : null}

      <section className="d15-panel cm-list">
        <div className="cm-table-wrap">
          <table className="cm-table">
            <caption className="cm-sr">{def.title} sections</caption>
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col">Status</th>
                {keyed.reorder ? <th scope="col">Order</th> : null}
                {keyed.toggle ? <th scope="col">On website</th> : null}
                <th scope="col">Updated</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((k, index) => {
                const row = byKey.get(k);
                const section = sectionOf(k);
                const perms = permsFor(row);
                const hidden = { module: def.key, returnTo };
                return (
                  <tr key={k}>
                    <td data-label="Section">
                      <strong>{section.label}</strong>
                      <small className="cm-row-note">{section.hint}</small>
                    </td>
                    <td data-label="Status">{row ? <StatusBadge status={row.publication_status} /> : <span className="cm-row-note">Not created yet</span>}</td>
                    {keyed.reorder ? (
                      <td data-label="Order">
                        {row ? (
                          <div className="cm-actions">
                            <form action={moveSection}>
                              <input type="hidden" name="module" value={def.key} />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <input type="hidden" name="id" value={row.id} />
                              <input type="hidden" name="direction" value="up" />
                              <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="...">Up</SubmitButton>
                            </form>
                            <form action={moveSection}>
                              <input type="hidden" name="module" value={def.key} />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <input type="hidden" name="id" value={row.id} />
                              <input type="hidden" name="direction" value="down" />
                              <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="...">Down</SubmitButton>
                            </form>
                          </div>
                        ) : (
                          <span className="cm-row-note">Create first</span>
                        )}
                        <small className="cm-row-note">Position {index + 1}</small>
                      </td>
                    ) : null}
                    {keyed.toggle ? (
                      <td data-label="On website">
                        {row ? (
                          <div className="cm-actions">
                            <span className={`cm-badge ${row.enabled === false ? 'cm-badge-archived' : 'cm-badge-published'}`}>
                              {row.enabled === false ? 'Hidden' : 'Shown'}
                            </span>
                            {caps.draft ? (
                              <form action={setSectionSetting}>
                                <input type="hidden" name="module" value={def.key} />
                                <input type="hidden" name="returnTo" value={returnTo} />
                                <input type="hidden" name="id" value={row.id} />
                                <input type="hidden" name="value" value={row.enabled === false ? 'true' : 'false'} />
                                <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="Saving...">
                                  {row.enabled === false ? 'Show' : 'Hide'}
                                </SubmitButton>
                              </form>
                            ) : null}
                          </div>
                        ) : (
                          <span className="cm-row-note">Create first</span>
                        )}
                      </td>
                    ) : null}
                    <td data-label="Updated">{row ? fmtDateTime(text(row.updated_at)) : '-'}</td>
                    <td data-label="Actions">
                      <div className="cm-actions">
                        {row && perms.edit ? (
                          <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?edit=${k}`}>Edit</Link>
                        ) : null}
                        {!row && caps.draft ? (
                          <Link className="cm-btn cm-btn-primary cm-btn-sm" href={`${returnTo}?new=${k}`}>Create</Link>
                        ) : null}
                        {row ? (
                          <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?preview=${k}`}>Preview</Link>
                        ) : null}
                        {row && (perms.actions as string[]).map((a) => {
                          const meta = actionMeta[a as keyof typeof actionMeta];
                          return (
                            <ConfirmAction
                              key={a}
                              action={transitionRecord}
                              fields={{ ...hidden, id: row.id, action: a }}
                              label={meta.label}
                              tone={meta.tone}
                              confirm={meta.confirm}
                              needsReason={meta.needsReason}
                              compact
                            />
                          );
                        })}
                        {row && row.created_by && names.get(String(row.created_by)) ? (
                          <small className="cm-row-note">by {names.get(String(row.created_by))}</small>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="cm-row-note">
          {isReview
            ? 'Barangay Information changes go through review: a different person must approve and publish them.'
            : 'Changing the text of a published section returns it to draft until it is published again. Show, hide and order changes take effect immediately.'}
        </p>
      </section>
    </>
  );
}

