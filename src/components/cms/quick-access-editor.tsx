'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { publishQuick, saveQuickDraft } from '@/app/admin/cms/homepage/quick-access-actions';
import {
  QUICK_DEFAULT_CARDS,
  QUICK_ICON_GLYPH,
  QUICK_ICON_KEYS,
  QUICK_ICON_MAX_BYTES,
  QUICK_MAX_CARDS,
  validateQuickContent,
  type QuickCard,
  type QuickContent,
  type QuickIconKey,
} from '@/lib/homepage-quick';
import { HERO_IMAGE_TYPES, heroImagePublicUrl } from '@/lib/homepage-hero';
import { detectImageType, imageExtension } from '@/lib/image-signature';
import { createClient } from '@/lib/supabase/browser';
import type { HeroRevision } from '@/components/cms/hero-editor';

type Status = { tone: 'success' | 'error'; text: string } | null;
type Busy = null | 'save' | 'publish' | 'upload';

const ICON_LABELS: Record<QuickIconKey, string> = {
  services: 'Services (list)', calendar: 'Calendar', megaphone: 'Announcements', projects: 'Projects',
  youth: 'Youth', gallery: 'Gallery', emergency: 'Emergency (cross)', home: 'Home', info: 'Information',
  contact: 'Contact (envelope)', news: 'News (circle)', people: 'People',
};

const NEW_CARD: QuickCard = { title: 'New card', description: '', href: '/', icon: 'info', visible: true, icon_image: null };

export function QuickAccessEditor({
  initialDraft,
  published,
  hasDraft,
  supabaseUrl,
}: {
  initialDraft: QuickContent | null;
  published: QuickContent;
  hasDraft: boolean;
  supabaseUrl: string;
  revisions?: HeroRevision[];
}) {
  const router = useRouter();
  const start = initialDraft ?? published;
  const [form, setForm] = useState<QuickContent>(start);
  const [baseline, setBaseline] = useState<QuickContent>(start);
  const [draftExists, setDraftExists] = useState(hasDraft);
  const [busy, setBusy] = useState<Busy>(null);
  const [status, setStatus] = useState<Status>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);
  const check = validateQuickContent(form);
  const shownCards = form.cards.filter((c) => c.visible);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function updateCard(index: number, patch: Partial<QuickCard>) {
    setForm((f) => ({ ...f, cards: f.cards.map((c, i) => (i === index ? { ...c, ...patch } : c)) }));
  }

  function moveCard(index: number, direction: -1 | 1) {
    setForm((f) => {
      const target = index + direction;
      if (target < 0 || target >= f.cards.length) return f;
      const cards = [...f.cards];
      [cards[index], cards[target]] = [cards[target], cards[index]];
      return { ...f, cards };
    });
  }

  function removeCard(index: number) {
    if (!window.confirm('Remove this card from the draft? It stays live until you publish.')) return;
    setForm((f) => ({ ...f, cards: f.cards.filter((_, i) => i !== index) }));
  }

  function addCard() {
    setForm((f) => (f.cards.length >= QUICK_MAX_CARDS ? f : { ...f, cards: [...f.cards, { ...NEW_CARD }] }));
  }

  function resetToDefaults() {
    if (!window.confirm('Replace the draft with the original seven cards? Nothing goes live until you publish.')) return;
    setForm({ visible: true, cards: QUICK_DEFAULT_CARDS.map((c) => ({ ...c, icon_image: null })) });
  }

  async function uploadIcon(index: number, file: File) {
    setStatus(null);
    if (!(HERO_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setStatus({ tone: 'error', text: 'Choose a JPEG, PNG or WebP image for the icon.' });
      return;
    }
    if (file.size > QUICK_ICON_MAX_BYTES) {
      setStatus({ tone: 'error', text: 'The icon must be 1 MB or smaller.' });
      return;
    }
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const detected = detectImageType(head);
    if (!detected || detected !== file.type) {
      setStatus({ tone: 'error', text: 'The file content does not match a valid image of this type.' });
      return;
    }

    setBusy('upload');
    const now = new Date();
    const path = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${imageExtension(detected)}`;
    const { error } = await createClient()
      .storage.from('public-images')
      .upload(path, file, { contentType: detected, upsert: false, cacheControl: '3600' });
    setBusy(null);

    if (error) {
      setStatus({ tone: 'error', text: `Upload failed: ${error.message}` });
      return;
    }
    updateCard(index, { icon_image: path });
    setStatus({ tone: 'success', text: 'Icon uploaded. Save the draft, then publish to show it on the homepage.' });
  }

  async function handleSave() {
    if (!check.ok) {
      setStatus({ tone: 'error', text: check.error });
      return;
    }
    setBusy('save');
    setStatus(null);
    const result = await saveQuickDraft(check.value);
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
    if (!window.confirm('Publish these quick access cards to the public homepage now?')) return;
    setBusy('publish');
    setStatus(null);
    const result = await publishQuick();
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

  return (
    <>
      <section className="hcms-editor" aria-labelledby="quick-editor-title">
        <div className="hcms-head">
          <h2 id="quick-editor-title">Quick access links</h2>
          <span className={`hcms-pill ${pillClass}`} role="status">{pillText}</span>
        </div>
        <p className="hcms-hint">Up to {QUICK_MAX_CARDS} cards, shown in a row of seven on the homepage. Hidden cards stay in the list.</p>

        <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
          <label className="hcms-check">
            <input type="checkbox" checked={form.visible} onChange={(e) => setForm((f) => ({ ...f, visible: e.target.checked }))} />
            Show the quick access section on the public homepage
          </label>

          {form.cards.map((card, index) => {
            const iconUrl = heroImagePublicUrl(card.icon_image, supabaseUrl);
            return (
              <fieldset key={index} className="hcms-field hcms-wide hcms-buttons">
                <legend>Card {index + 1}{card.visible ? '' : ' (hidden)'}</legend>
                <div className="hcms-grid">
                  <div className="hcms-field">
                    <label htmlFor={`qa-${index}-title`}>Title</label>
                    <input id={`qa-${index}-title`} type="text" maxLength={60} value={card.title} onChange={(e) => updateCard(index, { title: e.target.value })} />
                  </div>
                  <div className="hcms-field">
                    <label htmlFor={`qa-${index}-icon`}>Preset icon</label>
                    <select id={`qa-${index}-icon`} value={card.icon} onChange={(e) => updateCard(index, { icon: e.target.value as QuickIconKey })}>
                      {QUICK_ICON_KEYS.map((k) => (
                        <option key={k} value={k}>{QUICK_ICON_GLYPH[k]} {ICON_LABELS[k]}</option>
                      ))}
                    </select>
                    <span className="hcms-hint">Used when no custom icon is uploaded.</span>
                  </div>
                  <div className="hcms-field hcms-wide">
                    <span className="hcms-label">Custom icon (optional)</span>
                    <div className="hcms-image">
                      <div className="hcms-thumb">
                        {iconUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={iconUrl} alt="Custom icon in the draft" />
                        ) : (
                          <span>{QUICK_ICON_GLYPH[card.icon]} preset</span>
                        )}
                      </div>
                      <div>
                        <label className="hcms-button-label" htmlFor={`qa-${index}-icon-file`}>
                          <span className="cm-btn cm-btn-neutral cm-btn-sm">
                            {busy === 'upload' ? 'Uploading…' : card.icon_image ? 'Replace icon' : 'Upload custom icon'}
                          </span>
                        </label>
                        <input
                          id={`qa-${index}-icon-file`}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hcms-file"
                          disabled={busy !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) void uploadIcon(index, file);
                          }}
                        />
                        <span className="hcms-hint">PNG, JPEG or WebP, up to 1 MB. A square image works best.</span>
                        {card.icon_image ? (
                          <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm hcms-remove" onClick={() => updateCard(index, { icon_image: null })} disabled={busy !== null}>
                            Use preset icon
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="hcms-field hcms-wide">
                    <label htmlFor={`qa-${index}-description`}>Description</label>
                    <input id={`qa-${index}-description`} type="text" maxLength={160} value={card.description} onChange={(e) => updateCard(index, { description: e.target.value })} />
                  </div>
                  <div className="hcms-field hcms-wide">
                    <label htmlFor={`qa-${index}-href`}>Destination (internal page)</label>
                    <input id={`qa-${index}-href`} type="text" maxLength={200} value={card.href} onChange={(e) => updateCard(index, { href: e.target.value })} placeholder="/services" />
                    <span className="hcms-hint">Start with / and link to a page on this website.</span>
                  </div>
                </div>
                <div className="hcms-buttons-row">
                  <label className="hcms-check">
                    <input type="checkbox" checked={card.visible} onChange={(e) => updateCard(index, { visible: e.target.checked })} />
                    Show this card
                  </label>
                  <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={() => moveCard(index, -1)} disabled={index === 0 || busy !== null}>Move up</button>
                  <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={() => moveCard(index, 1)} disabled={index === form.cards.length - 1 || busy !== null}>Move down</button>
                  <button type="button" className="cm-btn cm-btn-danger cm-btn-sm" onClick={() => removeCard(index)} disabled={busy !== null}>Remove card</button>
                </div>
              </fieldset>
            );
          })}

          <div className="hcms-buttons-row">
            <button type="button" className="cm-btn cm-btn-neutral cm-btn-sm" onClick={addCard} disabled={form.cards.length >= QUICK_MAX_CARDS || busy !== null}>
              Add card
            </button>
            <button type="button" className="cm-btn cm-btn-ghost cm-btn-sm" onClick={resetToDefaults} disabled={busy !== null}>
              Restore original seven cards in draft
            </button>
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
            {form.visible && shownCards.length > 0 ? (
              <div className="p4-shortcuts">
                {shownCards.map((c, index) => {
                  const iconUrl = heroImagePublicUrl(c.icon_image, supabaseUrl);
                  return (
                    <span key={index} className="p4-shortcut">
                      <span className={`p4-icon p4-icon-${index}`}>
                        {iconUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="p4-icon-img" src={iconUrl} alt="" width={28} height={28} />
                        ) : (
                          QUICK_ICON_GLYPH[c.icon]
                        )}
                      </span>
                      <strong>{c.title}</strong>
                      <small>{c.description}</small>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="hcms-hint">The quick access section is hidden on the public homepage.</p>
            )}
          </div>
        </div>
        <p className="hcms-hint">This preview uses the draft. Links are not active here.</p>
      </aside>
    </>
  );
}
