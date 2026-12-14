import { setServiceRequirements } from '@/app/admin/cms-actions';
import { SubmitButton } from '@/components/cms/submit-button';

/** The requirement list of a service: one per line, in order. Saved in one database call. */
export function RequirementsPanel({ serviceId, returnTo, items }: { serviceId: string; returnTo: string; items: string[] }) {
  return (
    <section className="cm-committees" aria-labelledby="requirements-title">
      <h3 id="requirements-title">Requirements</h3>
      <p className="cm-row-note">One requirement per line, in the order they should be shown. Up to 30 lines.</p>
      <form action={setServiceRequirements}>
        <input type="hidden" name="module" value="services" />
        <input type="hidden" name="id" value={serviceId} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <label htmlFor="requirements-text" className="cm-sr">Requirements, one per line</label>
        <textarea id="requirements-text" name="items" rows={5} maxLength={9000} defaultValue={items.join('\n')} className="cm-requirements" />
        <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Save requirements</SubmitButton>
      </form>
    </section>
  );
}
