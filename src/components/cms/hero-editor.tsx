'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
import { publishHero, restoreHeroRevision, saveHeroDraft } from '@/app/admin/cms/homepage/actions';
import {
  HERO_DEFAULTS,
  HERO_IMAGE_MAX_BYTES,
  HERO_IMAGE_TYPES,
  heroBackgroundStyle,
  heroImagePublicUrl,
  validateHeroContent,
  visibleHeroButtons,
  type HeroButton,
  type HeroContent,
} from '@/lib/homepage-hero';

export type HeroRevision = { id: string; title: string; published_at: string; restorable: boolean };

type Status = { tone: 'success' | 'error'; text: string } | null;
type Busy = null | 'upload' | 'save' | 'publish' | 'restore';
type Mode = 'desktop' | 'tablet' | 'mobile';
type ImageType = (typeof HERO_IMAGE_TYPES)[number];

const SECTION_NAMES = [
  'Hero Banner', 'Welcome Message', 'Barangay Introduction', 'Quick Access Services', 'Latest Announcements',
  'Latest News', 'Upcoming Events', 'Featured Tournaments', 'Featured Projects', 'Community Programs',
  'Barangay Statistics', 'Photo Highlights', 'Emergency Information',
];

const EXTENSION: Record<ImageType, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

// Checks the first bytes of the file, so a renamed non-image file is rejected before upload.
// The database policy and the bucket MIME rules are the authoritative checks.
function detectImageType(head: Uint8Array): ImageType | null {
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'image/jpeg';
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return 'image/png';
  if (
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50
  ) return 'image/webp';
  return null;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
}

export function HeroEditor({
  initialDraft,
  published,
  hasDraft,
  revisions,
  supabaseUrl,
}: {
  initialDraft: HeroContent | null;
  published: HeroContent;
  hasDraft: boolean;
  revisions: HeroRevision[];
  supabaseUrl: string;
}) {
  const router = useRouter();
  const start = initialDraft ?? published;
  const [form, setForm] = useState<HeroContent>(start);
  const [baseline, setBaseline] = useState<HeroContent>(start);
  const [draftExists, setDraftExists] = useState(hasDraft);
  const [busy, setBusy] = useState<Busy>(null);
  const [status, setStatus] = useState<Status>(null);
  const [mode, setMode] = useState<Mode>('desktop');

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const check = validateHeroContent(form);
  const previewImage = heroImagePublicUrl(form.image_path, supabaseUrl);
  const previewButtons = visibleHeroButtons(form.settings);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function setText(key: 'title' | 'subtitle' | 'body', value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setButton(which: 'primary' | 'secondary', patch: Partial<HeroButton>) {
    setForm((f) => ({ ...f, settings: { ...f.settings, [which]: { ...f.settings[which], ...patch } } }));
  }

  function setLayout(key: 'image_position' | 'overlay', value: string) {
    setForm((f) => ({ ...f, settings: { ...f.settings, [key]: value } as HeroContent['settings'] }));
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!(HERO_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setStatus({ tone: 'error', text: 'Choose a JPEG, PNG or WebP image.' });
      return;
    }
    if (file.size > HERO_IMAGE_MAX_BYTES) {
      setStatus({ tone: 'error', text: 'The image must be 5 MB or smaller.' });
      return;
    }
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const detected = detectImageType(head);
    if (!detected || detected !== file.type) {
      setStatus({ tone: 'error', text: 'The file content does not match a valid image of this type.' });
      return;
    }

    setBusy('upload');
    setStatus(null);
    const now = new Date();
    const path = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${EXTENSION[detected]}`;
    const { error } = await createClient()
      .storage.from('public-images')
      .upload(path, file, { contentType: detected, upsert: false, cacheControl: '3600' });
    setBusy(null);

    if (error) {
      setStatus({ tone: 'error', text: `Upload failed: ${error.message}` });
      return;
    }
    setForm((f) => ({ ...f, image_path: path }));
    setStatus({ tone: 'success', text: 'Image uploaded. Save the draft to keep it, then preview before publishing.' });
  }

  function removeImage() {
    if (!window.confirm('Remove the image from the draft? The current published image stays live until you publish.')) return;
    setForm((f) => ({ ...f, image_path: null }));
  }

  async function handleSave() {
    if (!check.ok) {
      setStatus({ tone: 'error', text: check.error });
      return;
    }
    setBusy('save');
    setStatus(null);
    const result = await saveHeroDraft(check.value);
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
    if (!window.confirm('Publish this banner to the public homepage now?')) return;
    setBusy('publish');
    setStatus(null);
    const result = await publishHero();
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
    const result = await restoreHeroRevision(id);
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
  const previewBackground = previewImage ? heroBackgroundStyle(previewImage, form.settings) : undefined;

  return (
    <div className="hcms">
      <nav className="hcms-nav" aria-label="Homepage sections">
        <h2>Homepage sections</h2>
        <ol>
          {SECTION_NAMES.map((name, index) => (
            <li key={name}>
              {index === 0 ? (
                <button type="button" className="is-active" aria-current="true">{name}</button>
              ) : (
                <span className="is-muted">{name}<small>Coming in the next phase</small></span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <section className="hcms-editor" aria-labelledby="hero-editor-title">
        <div className="hcms-head">
          <h2 id="hero-editor-title">Hero Banner</h2>
          <span className={`hcms-pill ${pillClass}`} role="status">{pillText}</span>
        </div>

        <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
          <div className="hcms-grid">
            <div className="hcms-field hcms-wide">
              <label htmlFor="hero-title">Welcome heading</label>
              <input id="hero-title" type="text" maxLength={120} value={form.title} onChange={(e) => setText('title', e.target.value)} />
              <span className="hcms-hint">{form.title.trim().length}/120 characters</span>
            </div>

            <div className="hcms-field hcms-wide">
              <label htmlFor="hero-subtitle">Subtitle (optional)</label>
              <input id="hero-subtitle" type="text" maxLength={200} value={form.subtitle} onChange={(e) => setText('subtitle', e.target.value)} />
              <span className="hcms-hint">{form.subtitle.trim().length}/200 characters</span>
            </div>

            <div className="hcms-field hcms-wide">
              <label htmlFor="hero-body">Description</label>
              <textarea id="hero-body" maxLength={600} value={form.body} onChange={(e) => setText('body', e.target.value)} />
              <span className="hcms-hint">{form.body.trim().length}/600 characters</span>
            </div>

            <div className="hcms-field hcms-wide">
              <span className="hcms-label">Hero image</span>
              <div className="hcms-image">
                <div className="hcms-thumb">
                  {previewImage ? (
                    // The image comes from the public Supabase bucket. next/image is not used so no remote host config is needed.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previewImage} alt="Current hero image in the draft" />
                  ) : (
                    <span>No image in the draft</span>
                  )}
                </div>
                <div>
                  <label className="hcms-button-label" htmlFor="hero-image-file">
                    <span className="cm-btn cm-btn-neutral cm-btn-sm">{busy === 'upload' ? 'Uploading…' : 'Upload new image'}</span>
                  </label>
                  <input id="hero-image-file" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} disabled={busy !== null} className="hcms-file" />
                  <span className="hcms-hint">JPEG, PNG or WebP, up to 5 MB. Uploading does not publish anything.</span>
                  {form.image_path ? (
                    <button type="button" className="cm-btn cm-btn-danger cm-btn-sm hcms-remove" onClick={removeImage} disabled={busy !== null}>
                      Remove image
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="hcms-field">
              <label htmlFor="hero-position">Image position</label>
              <select id="hero-position" value={form.settings.image_position} onChange={(e) => setLayout('image_position', e.target.value)}>
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>

            <div className="hcms-field">
              <label htmlFor="hero-overlay">Image overlay</label>
              <select id="hero-overlay" value={form.settings.overlay} onChange={(e) => setLayout('overlay', e.target.value)}>
                <option value="light">Light (more photo visible)</option>
                <option value="medium">Medium</option>
                <option value="strong">Strong (more text contrast)</option>
              </select>
            </div>

            {(['primary', 'secondary'] as const).map((which) => {
              const b = form.settings[which];
              const title = which === 'primary' ? 'Primary button' : 'Secondary button';
              return (
                <fieldset key={which} className="hcms-field hcms-wide hcms-buttons">
                  <legend>{title}</legend>
                  <div className="hcms-grid">
                    <div className="hcms-field">
                      <label htmlFor={`hero-${which}-label`}>Label</label>
                      <input id={`hero-${which}-label`} type="text" maxLength={40} value={b.label} onChange={(e) => setButton(which, { label: e.target.value })} />
                    </div>
                    <div className="hcms-field">
                      <label htmlFor={`hero-${which}-href`}>Destination (internal page)</label>
                      <input id={`hero-${which}-href`} type="text" maxLength={200} value={b.href} onChange={(e) => setButton(which, { href: e.target.value })} placeholder="/services" />
                      <span className="hcms-hint">Start with / and link to a page on this website.</span>
                    </div>
                  </div>
                  <label className="hcms-check">
                    <input type="checkbox" checked={b.visible} onChange={(e) => setButton(which, { visible: e.target.checked })} />
                    Show this button
                  </label>
                </fieldset>
              );
            })}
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

        {status ? (
          <p className={`hcms-status is-${status.tone}`} role="status" aria-live="polite">{status.text}</p>
        ) : null}

        <div className="hcms-revisions">
          <h3>Earlier published versions</h3>
          {revisions.length === 0 ? (
            <p className="hcms-hint">No earlier versions yet. A version is saved each time you publish.</p>
          ) : (
            <ul>
              {revisions.map((r) => (
                <li key={r.id}>
                  <span>{formatDate(r.published_at)} · {r.title || 'Untitled'}</span>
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
        <div className="hcms-modes" role="group" aria-label="Preview size">
          {(['desktop', 'tablet', 'mobile'] as const).map((m) => (
            <button key={m} type="button" className={`cm-btn cm-btn-ghost cm-btn-sm${mode === m ? ' is-selected' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m[0].toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
        <div className={`hcms-frame hcms-frame-${mode}`}>
          <div className="p4-home">
            <section className="p4-hero" style={previewBackground}>
              <div className="p4-container">
                <span className="p4-welcome">WELCOME TO</span>
                <h1>BARANGAY <span>IGDANLOG</span></h1>
                <h2>{form.title || HERO_DEFAULTS.title}</h2>
                {form.subtitle ? <p className="p4-hero-sub">{form.subtitle}</p> : null}
                <p>{form.body || HERO_DEFAULTS.body}</p>
                <div className="p4-buttons">
                  {previewButtons.map((b) => (
                    <a key={b.href + b.label} href={b.href} aria-disabled="true" tabIndex={-1} onClick={(e) => e.preventDefault()}>{b.label}</a>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>
        <p className="hcms-hint">This preview uses the draft. Links are disabled here.</p>
      </aside>
    </div>
  );
}
