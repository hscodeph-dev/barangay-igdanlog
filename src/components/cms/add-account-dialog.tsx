'use client';

import { useRef } from 'react';
import { createAccount } from '@/app/admin/user-actions';
import { SubmitButton } from '@/components/cms/submit-button';

const ROLES: [string, string][] = [
  ['barangay_admin', 'Barangay Admin'], ['barangay_official', 'Barangay Official'], ['sk_admin', 'SK Admin'],
  ['sk_official', 'SK Official'], ['content_editor', 'Content Editor'], ['super_admin', 'Super Admin (full access)'],
];

/** "Add New User" button and dialog. Super Admins only; the server checks again. */
export function AddAccountDialog({ returnTo }: { returnTo: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="cm-btn cm-btn-primary" onClick={() => ref.current?.showModal()}>Add New User</button>
      <dialog ref={ref} className="cm-dialog ac-dialog" aria-labelledby="add-account-title">
        <form action={createAccount} className="cm-form">
          <input type="hidden" name="returnTo" value={returnTo} />
          <h3 id="add-account-title">Add a new user</h3>
          <p className="cm-row-note">The person receives an email invitation to set their own password. No password is shown or stored here.</p>
          <div className="cm-field">
            <label htmlFor="ac-name">Full name <span className="cm-req" aria-hidden="true">*</span></label>
            <input id="ac-name" name="fullName" type="text" required minLength={2} maxLength={120} />
          </div>
          <div className="cm-field">
            <label htmlFor="ac-email">Email address <span className="cm-req" aria-hidden="true">*</span></label>
            <input id="ac-email" name="email" type="email" required maxLength={254} />
          </div>
          <div className="cm-field">
            <label htmlFor="ac-role">Role <span className="cm-req" aria-hidden="true">*</span></label>
            <select id="ac-role" name="role" required defaultValue="">
              <option value="" disabled>Choose a role</option>
              {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <small className="cm-help">Only Super Admins can create or promote another Super Admin.</small>
          </div>
          <div className="cm-dialog-actions">
            <button type="button" className="cm-btn cm-btn-neutral" onClick={() => ref.current?.close()}>Cancel</button>
            <SubmitButton className="cm-btn cm-btn-primary" pendingText="Sending invitation...">Create and send invitation</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
