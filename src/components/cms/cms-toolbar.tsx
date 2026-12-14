import Link from 'next/link';
import { statusLabels, statusList } from '@/lib/cms/workflow';

export function CmsToolbar({
  returnTo,
  q,
  status,
  singular,
}: {
  returnTo: string;
  q: string;
  status: string;
  singular: string;
}) {
  const filtered = q !== '' || status !== '';
  return (
    <form method="get" action={returnTo} className="cm-toolbar" role="search" aria-label={`Search ${singular} list`}>
      <div className="cm-toolbar-field">
        <label htmlFor="cm-q">Search by title</label>
        <input id="cm-q" name="q" type="search" defaultValue={q} maxLength={80} placeholder="Type a title" />
      </div>
      <div className="cm-toolbar-field">
        <label htmlFor="cm-status">Status</label>
        <select id="cm-status" name="status" defaultValue={status}>
          <option value="">All statuses</option>
          {statusList.map((s) => (
            <option key={s} value={s}>
              {statusLabels[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="cm-toolbar-buttons">
        <button type="submit" className="cm-btn cm-btn-primary">
          Filter
        </button>
        {filtered ? (
          <Link href={returnTo} className="cm-btn cm-btn-ghost">
            Clear
          </Link>
        ) : null}
      </div>
    </form>
  );
}
