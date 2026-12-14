import { setOfficialCommittees } from '@/app/admin/cms-actions';
import { SubmitButton } from '@/components/cms/submit-button';
import type { CommitteeState } from '@/lib/cms/data';

/** Choose which committees this official belongs to. Saved in one database call. */
export function CommitteePanel({ officialId, returnTo, state }: { officialId: string; returnTo: string; state: CommitteeState }) {
  return (
    <section className="cm-committees" aria-labelledby="committees-title">
      <h3 id="committees-title">Committees</h3>
      {state.committees.length === 0 ? (
        <p className="cm-row-note">No committees are set up yet. Ask the administrator to add them.</p>
      ) : (
        <form action={setOfficialCommittees}>
          <input type="hidden" name="module" value="officials" />
          <input type="hidden" name="id" value={officialId} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <fieldset className="cm-check-group">
            <legend className="cm-sr">Committees for this official</legend>
            {state.committees.map((c) => (
              <label key={c.id} className="cm-check">
                <input type="checkbox" name="committee" value={c.id} defaultChecked={state.selected.includes(c.id)} />
                <span>{c.name}</span>
              </label>
            ))}
          </fieldset>
          <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Save committees</SubmitButton>
        </form>
      )}
    </section>
  );
}
