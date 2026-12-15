'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { publishList, restoreListRevision, saveListDraft } from '@/app/admin/cms/homepage/list-actions';
import { LIST_CAP, LIST_LABEL, LIST_SOURCE, validateListContent, type ListContent, type ListKey } from '@/lib/homepage-lists';
import type { HeroRevision } from '@/components/cms/hero-editor';

type Status = { tone: 'success' | 'error'; text: string } | null;
type Busy = null | 'save' | 'publish' | 'restore';
type Option = { id: string; title: string };

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

export function ListSectionEditor({
  section,
  initialDraft,
  published,
  hasDraft,
  revisions,
  options,
  titles,
}: {
  section: ListKey;
  initialDraft: ListContent | null;
  published: ListContent;
  hasDraft: boolean;
  revisions: HeroRevision[];
  options: Option[];
  titles: Record<string, string>;
}) {
  const router = useRouter();
  const start = initialDraft ?? published;
  const [form, setForm] = useState<ListContent>(start);
  const [baseline, setBaseline] = useState<ListContent>(start);
  const [draftExists, setDraftExists] = useState(hasDraft);
  const [busy, setBusy] = useState<Busy>(null);
  const [status, setStatus] = useState<Status>(null);
  const [addId, setAddId] = useState('');

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const check = validateListContent(section, form);
  const cap = LIST_CAP[section];
  const selectedIds = new Set(form.items.map((i) => i.id));
  const available = options.filter((o) => !selectedIds.has(o.id));
  const label = LIST_LABEL[section];
  const nameOf = (id: string) => titles[id] ?? options.find((o) => o.id === id)?.title ?? 'Unavailable item (no longer published)';

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function addItem() {
    if (!addId || form.items.length >= cap) return;
    setForm((f) => ({ ...f, items: [...f.items, { source: LIST_SOURCE[section], id: addId, featured: false }] }));
    setAddId('');
  }

  function removeItem(index: number) {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }));
  }

  function moveItem(index: number, direction: -1 | 1) {
    setForm((f) => {
      const target = index + direction;
      if (target < 0 || target >= f.items.length) return f;
      const items = [...f.items];
      [items[index], items[target]] = [items[target], items[index]];
      return { ...f, items };
    });
  }

  function setFeatured(index: number, featured: boolean) {
    setForm((f) => ({ ...f, items: f.items.map((it, i) => (i === index ? { ...it, featured } : it)) }));
  }

  async function handleSave() {
    if (!check.ok) {
      setStatus({ tone: 'error', text: check.error });
      return;
    }
    setBusy('save');
    setStatus(null);
    const result = await saveListDraft(section, check.value);
    setBusy(null);
    if (!result.ok) {
      setStatus({ tone: 'error', text: result.error });
      return;
    }
    setBaseline(check.value);
    setForm(check.value);
    setDraftExists(true);
    setStatus({ tone: 'success', text: result.message });
  }

  async function handlePublish() {
    if (dirty) {
      setStatus({ tone: 'error', text: 'Save the draft before publishing.' });
      return;
    }
    if (!window.confirm(`Publish the ${label.toLowerCase()} to the public homepage now?`)) return;
    setBusy('publish');
    setStatus(null);
    const result = await publishList(section);
    setBusy(null);
    if (!result.ok) {
      setStatus({ tone: 'error', text: result.error });
      return;
    }
    setDraftExists(false);
    setStatus({ tone: 'success', text: result.message });
    router.refresh();
  }

  async function handleRestore(id: string) {
    if (dirty) {
      setStatus({ tone: 'error', text: 'Save or undo your changes before loading an earlier version.' });
      return;
    }
    if (!window.confirm('Load this earlier version into the draft? It will not go live until you publish.')) return;
    setBusy('restore');
    setStatus(null);
    const result = await restoreListRevision(id);
    setBusy(null);
    if (!result.ok) {
      setStatus({ tone: 'error', text: result.error });
      return;
    }
    setStatus({ tone: 'success', text: result.message });
    router.refresh();
  }

  const pillClass = dirty ? 'is-dirty' : draftExists ? 'is-draft' : 'is-live';
  const pillText = dirty ? 'Unsaved changes' : draftExists ? 'Draft saved, not published' : 'Published';

  return (
    <>
      <section className="hcms-editor" aria-labelledby={`list-${section}-title`}>
        <div className="hcms-head">
          <h2 id={`list-${section}-title`}>{label}</h2>
          <span className={`hcms-pill ${pillClass}`} role="status">{pillText}</span>
        </div>
        <p className="hcms-hint">
          Choose from items that are already published. Up to {cap} items. Featured items appear first.
          Editing an item on its own page updates it here automatically.
        </p>

        <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
          <label className="hcms-check">
            <input type="checkbox" checked={form.visible} onChange={(e) => setForm((f) => ({ ...f, visible: e.target.checked }))} />
            Show this list on the public homepage
          </label>

          <div className="hcms-field hcms-wide hcms-buttons">
            <span className="hcms-label">Items on this list ({form.items.length} of {cap})</span>
            {form.items.length === 0 ? (
              <p className="hcms-hint">No items selected. The public list will show nothing until you add items and publish.</p>
            ) : (
              <ol className="hcms-items">
                {form.items.map((item, index) => (
                  <li key={item.id}>
                    <span className="hcms-item-title">{nameOf(item.id)}</span>
                    <label className="hcms-check">
                      <input type="checkbox" checked={item.featured} onChange={(e) => setFeatured(index, e.target.checked)} />
                      Featured
                    </label>
                    <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={() => moveItem(index, -1)} disabled={index === 0 || busy !== null}>Move up</button>
                    <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={() => moveItem(index, 1)} disabled={index === form.items.length - 1 || busy !== null}>Move down</button>
                    <button type="button" className="cm-btn cm-btn-danger cm-btn-sm" onClick={() => removeItem(index)} disabled={busy !== null}>Remove</button>
                  </li>
                ))}
              </ol>
            )}

            <div className="hcms-buttons-row">
              <label className="hcms-field" htmlFor={`add-${section}`}>
                <span className="hcms-label">Add a published item</span>
                <select id={`add-${section}`} value={addId} onChange={(e) => setAddId(e.target.value)} disabled={form.items.length >= cap}>
                  <option value="">Choose an item…</option>
                  {available.map((o) => (
                    <option key={o.id} value={o.id}>{o.title}</option>
                  ))}
                </select>
              </label>
              <button type="button" className="cm-btn cm-btn-neutral cm-btn-sm" onClick={addItem} disabled={!addId || form.items.length >= cap || busy !== null}>
                Add to list
              </button>
            </div>
            {options.length === 0 ? <p className="hcms-hint">There are no published items to choose from yet. Publish items on their own pages first.</p> : null}
          </div>

          {check.ok ? null : <p className="hcms-error" role="alert">{check.error}</p>}

          <div className="hcms-actions">
            <button type="submit" className="cm-btn cm-btn-neutral" disabled={busy !== null || !check.ok}>
              {busy === 'save' ? 'Saving…' : 'Save draft'}
            </button>
            <button type="button" className="cm-btn cm-btn-primary" onClick={handlePublish} disabled={busy !== null || dirty || !draftExists}>
              {busy === 'publish' ? 'Publishing…' : 'Publish changes'}
            </button>
          </div>
        </form>

        {status ? <p className={`hcms-status is-${status.tone}`} role="status" aria-live="polite">{status.text}</p> : null}

        <div className="hcms-revisions">
          <h3>Earlier published versions</h3>
          {revisions.length === 0 ? (
            <p className="hcms-hint">No earlier versions yet. A version is saved each time you publish.</p>
          ) : (
            <ul>
              {revisions.map((r) => (
                <li key={r.id}>
                  <span>{formatDate(r.published_at)}</span>
                  {r.restorable ? (
                    <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={() => handleRestore(r.id)} disabled={busy !== null}>
                      Load into draft
                    </button>
                  ) : (
                    <small className="hcms-hint">Cannot be restored</small>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <aside className="hcms-preview" aria-label="Live preview">
        <h2>Live preview</h2>
        <div className="hcms-frame hcms-frame-desktop">
          <div className="p4-home">
            {form.visible ? (
              form.items.length > 0 ? (
                <ol className="hcms-items hcms-items-plain">
                  {[...form.items]
                    .map((item, index) => ({ item, index }))
                    .sort((a, b) => Number(b.item.featured) - Number(a.item.featured) || a.index - b.index)
                    .map(({ item }) => (
                      <li key={item.id}>
                        {item.featured ? <span className="p4-status">Featured</span> : null} {nameOf(item.id)}
                      </li>
                    ))}
                </ol>
              ) : (
                <p className="hcms-hint">This list has no items yet.</p>
              )
            ) : (
              <p className="hcms-hint">This list is hidden on the public homepage.</p>
            )}
          </div>
        </div>
        <p className="hcms-hint">The preview shows titles only. The public homepage shows the full cards.</p>
      </aside>
    </>
  );
}
