'use client';

import { useState } from 'react';
import { saveWebsiteIdentity } from '@/app/admin/website-actions';

/** Website name and tagline, with a live preview of the top header. */
export function IdentityForm({ name, tagline }: { name: string; tagline: string }) {
  const [draftName, setDraftName] = useState(name);
  const [draftTagline, setDraftTagline] = useState(tagline);
  const words = draftName.trim().split(/\s+/).filter(Boolean);
  const first = words[0] ?? '';
  const rest = words.slice(1).join(' ');

  return (
    <div className="ident">
      <form action={saveWebsiteIdentity} className="ident-form">
        <div className="ident-field">
          <label htmlFor="websiteName">Website name</label>
          <input id="websiteName" name="websiteName" type="text" required minLength={2} maxLength={100}
            value={draftName} onChange={(e) => setDraftName(e.target.value)} />
          <small>Shown in the top header of the public website. Two to 100 characters.</small>
        </div>
        <div className="ident-field">
          <label htmlFor="tagline">Tagline</label>
          <input id="tagline" name="tagline" type="text" maxLength={160}
            value={draftTagline} onChange={(e) => setDraftTagline(e.target.value)} placeholder="Optional. Shown under the name." />
          <small>Optional. Up to 160 characters. Leave empty to show the location instead.</small>
        </div>
        <button type="submit" className="ident-save">Save and publish</button>
        <p className="ident-note">Saving publishes the name and tagline straight away. Every change is recorded in the website log.</p>
      </form>

      <aside className="ident-preview" aria-label="Header preview">
        <p className="ident-preview-label">Header preview</p>
        <div className="ident-brand">
          <span className="ident-seal" aria-hidden="true">BI</span>
          <span>
            <strong>{rest ? <>{first} <em>{rest}</em></> : first || 'Website name'}</strong>
            {draftTagline.trim() ? <small>{draftTagline.trim()}</small> : <small>Taguig City, Metro Manila</small>}
          </span>
        </div>
      </aside>
    </div>
  );
}
