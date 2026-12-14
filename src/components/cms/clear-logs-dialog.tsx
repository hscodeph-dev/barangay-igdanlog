'use client';

import { useRef, useState } from 'react';
import { clearActivityLogs } from '@/app/admin/activity-actions';

// Clear Logs: a dialog that explains what will be removed, and only enables the button when the
// exact confirmation word is typed and the acknowledgement is ticked. The server checks both again.
export function ClearLogsDialog({ start, end, hasRange }: { start: string; end: string; hasRange: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState('');
  const [understood, setUnderstood] = useState(false);
  const word = hasRange ? 'CLEAR' : 'CLEAR ALL';
  const ready = typed === word && understood;

  function close() {
    ref.current?.close();
    setTyped('');
    setUnderstood(false);
  }

  return (
    <>
      <button type="button" className="al-btn al-btn-clear-logs" onClick={() => ref.current?.showModal()}>Clear Logs</button>
      <dialog ref={ref} className="cm-dialog al-dialog" aria-labelledby="clear-title" onClose={close}>
        <form action={clearActivityLogs} className="cm-form">
          <input type="hidden" name="start" value={start} />
          <input type="hidden" name="end" value={end} />
          <input type="hidden" name="confirm" value={typed} />
          <h3 id="clear-title">Clear activity logs?</h3>
          {hasRange ? (
            <p className="cm-alert cm-alert-error" role="alert">
              This permanently removes the activity records dated {start || 'the beginning'} to {end || 'today'} (Philippine Time).
              Records outside these dates are kept. This cannot be undone.
            </p>
          ) : (
            <p className="cm-alert cm-alert-error" role="alert">
              No dates are selected, so this permanently removes ALL activity logs. This cannot be undone.
            </p>
          )}
          <p className="cm-row-note">A record of this clear (who, when, and how many records) is kept in a protected audit that cannot be removed.</p>
          <div className="cm-field">
            <label htmlFor="clear-confirm">Type <strong>{word}</strong> to confirm</label>
            <input id="clear-confirm" type="text" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
          <label className="cm-check">
            <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} />
            <span>I understand these records will be permanently removed.</span>
          </label>
          <div className="cm-dialog-actions">
            <button type="button" className="cm-btn cm-btn-neutral" onClick={close}>Cancel</button>
            <button type="submit" className="al-btn al-btn-clear-logs" disabled={!ready}>Clear Logs</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
