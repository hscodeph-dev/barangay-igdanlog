'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { publishText, saveTextDraft } from '@/app/admin/cms/homepage/text-actions';
import { TEXT_SECTION_LABELS, validateTextContent, introButton, type TextContent, type TextSectionKey } from '@/lib/homepage-text';
import type { HeroRevision } from '@/components/cms/hero-editor';

type Status = { tone: 'success' | 'error'; text: string } | null;
type Busy = null | 'save' | 'publish' | 'restore';


export function TextSectionEditor({
  section,
  initialDraft,
  published,
  hasDraft,
}: {
  section: TextSectionKey;
  initialDraft: TextContent | null;
  published: TextContent;
  hasDraft: boolean;
  revisions: HeroRevision[];
}) {
  const router = useRouter();
  const start = initialDraft ?? published;
  const [form, setForm] = useState<TextContent>(start);
  const [baseline, setBaseline] = useState<TextContent>(start);
  const [draftExists, setDraftExists] = useState(hasDraft);
  const [busy, setBusy] = useState<Busy>(null);
  const [status, setStatus] = useState<Status>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const check = validateTextContent(form);
  const label = TEXT_SECTION_LABELS[section];
  const previewButton = introButton({ button: form.button });

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function setButton(patch: Partial<TextContent['button']>) {
    setForm((f) => ({ ...f, button: { ...f.button, ...patch } }));
  }

  async function handleSave() {
    if (!check.ok) {
      setStatus({ tone: 'error', text: check.error });
      return;
    }
    setBusy('save');
    setStatus(null);
    const result = await saveTextDraft(section, check.value);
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
    const result = await publishText(section);
    setBusy(null);
    if (!result.ok) {
      setStatus({ tone: 'error', text: result.error });
      return;
    }
    setDraftExists(false);
    setStatus({ tone: 'success', text: result.message });
    router.refresh();
  }

  const pillClass = dirty ? 'is-dirty' : draftExists ? 'is-draft' : 'is-live';
  const pillText = dirty ? 'Unsaved changes' : draftExists ? 'Draft saved, not published' : 'Published';
  const inputId = (name: string) => `${section}-${name}`;

  return (
    <>
      <section className="hcms-editor" aria-labelledby={`${section}-editor-title`}>
        <div className="hcms-head">
          <h2 id={`${section}-editor-title`}>{label}</h2>
          <span className={`hcms-pill ${pillClass}`} role="status">{pillText}</span>
        </div>

        <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
          <div className="hcms-grid">
            <div className="hcms-field hcms-wide">
              <label htmlFor={inputId('title')}>Heading</label>
              <input id={inputId('title')} type="text" maxLength={120} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
              <span className="hcms-hint">{form.title.trim().length}/120 characters</span>
            </div>

            <div className="hcms-field hcms-wide">
              <label htmlFor={inputId('body')}>Text</label>
              <textarea id={inputId('body')} maxLength={1200} value={form.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
              <span className="hcms-hint">{form.body.trim().length}/1200 characters. Leave empty to show only the heading.</span>
            </div>

            <fieldset className="hcms-field hcms-wide hcms-buttons">
              <legend>Button (optional)</legend>
              <div className="hcms-grid">
                <div className="hcms-field">
                  <label htmlFor={inputId('button-label')}>Label</label>
                  <input id={inputId('button-label')} type="text" maxLength={40} value={form.button.label} onChange={(e) => setButton({ label: e.target.value })} />
                </div>
                <div className="hcms-field">
                  <label htmlFor={inputId('button-href')}>Destination (internal page)</label>
                  <input id={inputId('button-href')} type="text" maxLength={200} value={form.button.href} onChange={(e) => setButton({ href: e.target.value })} placeholder="/about" />
                  <span className="hcms-hint">Start with / and link to a page on this website.</span>
                </div>
              </div>
              <label className="hcms-check">
                <input type="checkbox" checked={form.button.visible} onChange={(e) => setButton({ visible: e.target.checked })} />
                Show this button
              </label>
            </fieldset>

            <label className="hcms-check hcms-wide">
              <input type="checkbox" checked={form.visible} onChange={(e) => setForm((f) => ({ ...f, visible: e.target.checked }))} />
              Show this section on the public homepage
            </label>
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

      </section>

      <aside className="hcms-preview" aria-label="Live preview">
        <h2>Live preview</h2>
        <div className="hcms-frame hcms-frame-desktop">
          <div className="p4-home">
            {form.visible ? (
              <section className="p4-intro">
                <h2>{form.title || 'Heading'}</h2>
                {form.body ? <p>{form.body}</p> : null}
                {previewButton ? <a className="p4-intro-btn" href={previewButton.href} aria-disabled="true" tabIndex={-1} onClick={(e) => e.preventDefault()}>{previewButton.label}</a> : null}
              </section>
            ) : (
              <p className="hcms-hint">This section is hidden on the public homepage.</p>
            )}
          </div>
        </div>
        <p className="hcms-hint">This preview uses the draft. Links are disabled here.</p>
      </aside>
    </>
  );
}
