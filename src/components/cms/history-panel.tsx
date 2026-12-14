import { fmtDateTime } from '@/components/cms/format';
import type { HistoryEntry } from '@/lib/cms/data';

const verbs: Record<string, string> = {
  submit: 'Submitted for approval',
  approve: 'Approved',
  publish: 'Published',
  reject: 'Rejected',
  archive: 'Archived',
  revert: 'Returned to draft',
  delete: 'Deleted',
};

export function HistoryPanel({
  entries,
  names,
  userId,
  created,
}: {
  entries: HistoryEntry[];
  names: Map<string, string>;
  userId: string;
  created?: { at: string; by: string | null };
}) {
  const who = (id: string | null) => (id === userId ? 'You' : (id && names.get(id)) || 'A staff member');
  return (
    <section className="d15-panel cm-history" aria-labelledby="cm-history-title">
      <h2 id="cm-history-title">History</h2>
      {entries.length === 0 && !created ? <p>No workflow actions yet.</p> : null}
      <ol>
        {entries.map((e) => (
          <li key={e.id}>
            <strong>{verbs[e.action] ?? e.action}</strong> by {who(e.actor_id)}
            <small>{fmtDateTime(e.created_at)}</small>
            {e.reason ? <em>Reason: {e.reason}</em> : null}
          </li>
        ))}
        {created ? (
          <li>
            <strong>Created</strong> by {who(created.by)}
            <small>{fmtDateTime(created.at)}</small>
          </li>
        ) : null}
      </ol>
    </section>
  );
}
