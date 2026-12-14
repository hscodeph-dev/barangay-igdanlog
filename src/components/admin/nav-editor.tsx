'use client';

import { useState } from 'react';
import { saveNavigation } from '@/app/admin/customization-actions';

export type NavRow = { label: string; href: string; enabled: boolean };

// Menu editor: add, remove, reorder, show or hide. The order saved is the order shown on the website.
export function NavEditor({ initial }: { initial: NavRow[] }) {
  const [rows, setRows] = useState<NavRow[]>(initial);
  const update = (i: number, patch: Partial<NavRow>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
  };

  return (
    <form action={saveNavigation} className="nav-ed">
      <input type="hidden" name="items" value={JSON.stringify(rows)} />
      <ul className="nav-rows">
        {rows.map((r, i) => (
          <li key={i} className={r.enabled ? '' : 'nav-off'}>
            <label className="nav-show"><input type="checkbox" checked={r.enabled} onChange={(e) => update(i, { enabled: e.target.checked })} /><span className="cm-sr">Show in menu</span></label>
            <input aria-label={`Menu label ${i + 1}`} value={r.label} maxLength={60} placeholder="Label" onChange={(e) => update(i, { label: e.target.value })} />
            <input aria-label={`Link ${i + 1}`} value={r.href} maxLength={130} placeholder="/news" onChange={(e) => update(i, { href: e.target.value })} />
            <div className="nav-move">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">▲</button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down">▼</button>
              <button type="button" onClick={() => setRows(rows.filter((_, n) => n !== i))} aria-label="Remove">✕</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="nav-actions">
        <button type="button" className="cm-btn cm-btn-neutral" disabled={rows.length >= 12} onClick={() => setRows([...rows, { label: '', href: '/', enabled: true }])}>Add menu item</button>
        <button type="submit" className="cm-btn cm-btn-primary">Save menu</button>
      </div>
      <p className="cm-row-note">Up to 12 items. Links must be pages on this website (starting with /). Hidden items are kept but not shown.</p>
    </form>
  );
}
