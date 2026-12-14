'use client';

import { useState } from 'react';
import { publishContentBatch } from '@/app/admin/published-actions';
import { SubmitButton } from '@/components/cms/submit-button';

export type BatchItem = { key: string; type: string; title: string; status: string; author: string; updated: string };

// The list of items with check boxes. "Publish selected" publishes every ticked item in one step.
export function PublishBatchForm({ items, returnTo, status }: { items: BatchItem[]; returnTo: string; status: string }) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const all = picked.size === items.length && items.length > 0;
  const toggle = (k: string) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });

  return (
    <form action={publishContentBatch} onSubmit={(e) => {
      if (!window.confirm(`Publish ${picked.size} item${picked.size === 1 ? '' : 's'} on the public website now?`)) e.preventDefault();
    }}>
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="status" value={status} />
      <div className="pc-bar">
        <label className="cm-check">
          <input type="checkbox" checked={all} onChange={() => setPicked(all ? new Set() : new Set(items.map((i) => i.key)))} />
          <span>Select all ({items.length})</span>
        </label>
        <span className="cm-row-note">{picked.size} selected</span>
        <SubmitButton className="pc-publish" pendingText="Publishing...">Publish selected ({picked.size})</SubmitButton>
      </div>
      <div className="cm-table-wrap">
        <table className="cm-table">
          <caption className="cm-sr">Content waiting to be published</caption>
          <thead><tr><th scope="col"><span className="cm-sr">Select</span></th><th scope="col">Type</th><th scope="col">Title</th><th scope="col">Status</th><th scope="col">Author</th><th scope="col">Last change</th></tr></thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.key}>
                <td data-label="Select">
                  <input type="checkbox" name="item" value={it.key} aria-label={`Select ${it.title}`} checked={picked.has(it.key)} onChange={() => toggle(it.key)} />
                </td>
                <td data-label="Type">{it.type}</td>
                <td data-label="Title">{it.title}</td>
                <td data-label="Status">{it.status.replace('_', ' ')}</td>
                <td data-label="Author">{it.author}</td>
                <td data-label="Last change">{it.updated}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </form>
  );
}
