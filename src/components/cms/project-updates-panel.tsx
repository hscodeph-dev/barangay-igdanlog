import { deleteProjectUpdate, saveProjectUpdate } from '@/app/admin/cms-actions';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { SubmitButton } from '@/components/cms/submit-button';
import { fmtDateTime } from '@/components/cms/format';
import type { ProjectUpdateRow } from '@/lib/cms/data';

/** Progress updates of a project. Only barangay approvers can post or remove them; they are published when saved. */
export function ProjectUpdatesPanel({ projectId, returnTo, updates }: { projectId: string; returnTo: string; updates: ProjectUpdateRow[] }) {
  return (
    <section className="d15-panel cm-view" aria-labelledby="updates-title">
      <h2 id="updates-title">Project updates</h2>
      <p className="cm-row-note">Updates are shown on the public project page as soon as they are saved.</p>
      {updates.length === 0 ? <p>No updates have been posted yet.</p> : (
        <ol className="cm-updates">
          {updates.map((u) => (
            <li key={u.id}>
              <strong>{u.title}</strong>
              {u.progress_percent !== null ? <span className="cm-badge cm-badge-published"> {u.progress_percent}%</span> : null}
              <small>{fmtDateTime(u.created_at)}</small>
              {u.body ? <p className="cm-prose">{u.body}</p> : null}
              <ConfirmAction action={deleteProjectUpdate} fields={{ module: 'projects', returnTo, updateId: u.id }} label="Remove" tone="danger" confirm="Remove this update from the public project page?" compact />
            </li>
          ))}
        </ol>
      )}
      <form action={saveProjectUpdate} className="cm-form">
        <input type="hidden" name="module" value="projects" />
        <input type="hidden" name="id" value={projectId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <div className="cm-grid">
          <div className="cm-field cm-wide">
            <label htmlFor="upd-title">Update title <span className="cm-req" aria-hidden="true">*</span><span className="cm-sr"> (required)</span></label>
            <input id="upd-title" name="title" type="text" required maxLength={200} placeholder="For example: First section completed" />
          </div>
          <div className="cm-field cm-wide">
            <label htmlFor="upd-body">Details</label>
            <textarea id="upd-body" name="body" rows={3} maxLength={4000} />
          </div>
          <div className="cm-field">
            <label htmlFor="upd-progress">Progress (0 to 100, optional)</label>
            <input id="upd-progress" name="progress" type="number" min={0} max={100} step={1} />
          </div>
        </div>
        <SubmitButton className="cm-btn cm-btn-primary" pendingText="Posting...">Post update</SubmitButton>
      </form>
    </section>
  );
}
