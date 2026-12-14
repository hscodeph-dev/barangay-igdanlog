'use client';

import { useRef } from 'react';
import { SubmitButton } from '@/components/cms/submit-button';

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  label: string;
  tone: 'primary' | 'neutral' | 'danger';
  confirm?: string;
  needsReason?: boolean;
  compact?: boolean;
};

/**
 * A workflow button. When a confirmation text is given it first opens a dialog
 * (native <dialog>: focus is trapped, Escape closes it) and only submits on Confirm.
 */
export function ConfirmAction({ action, fields, label, tone, confirm, needsReason, compact }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const cls = `cm-btn cm-btn-${tone}${compact ? ' cm-btn-sm' : ''}`;
  const hidden = Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);

  if (!confirm) {
    return (
      <form action={action} className="cm-inline-form">
        {hidden}
        <SubmitButton className={cls} pendingText="Working...">
          {label}
        </SubmitButton>
      </form>
    );
  }

  return (
    <>
      <button type="button" className={cls} onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog ref={ref} className="cm-dialog" aria-labelledby={`dlg-${fields.id}-${fields.action}`}>
        <form action={action}>
          {hidden}
          <h3 id={`dlg-${fields.id}-${fields.action}`}>{label}?</h3>
          <p>{confirm}</p>
          {needsReason ? (
            <>
              <label htmlFor={`reason-${fields.id}`}>Reason (required)</label>
              <textarea id={`reason-${fields.id}`} name="reason" required minLength={3} maxLength={2000} rows={3} />
            </>
          ) : null}
          <div className="cm-dialog-actions">
            <button type="button" className="cm-btn cm-btn-neutral" onClick={() => ref.current?.close()}>
              Cancel
            </button>
            <SubmitButton className={`cm-btn cm-btn-${tone === 'neutral' ? 'primary' : tone}`} pendingText="Working...">
              Confirm
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
