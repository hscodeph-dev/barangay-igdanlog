'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { SubmitButton } from '@/components/cms/submit-button';
import type { FieldDef } from '@/lib/cms/registry';
import type { SaveState } from '@/app/admin/cms-actions';

type Props = {
  action: (prev: SaveState, formData: FormData) => Promise<SaveState>;
  moduleKey: string;
  recordId: string | null;
  returnTo: string;
  fields: FieldDef[];
  categories: { id: string; name: string }[];
  relations?: Record<string, { id: string; name: string }[]>;
  initial: Record<string, string>;
  canSubmit: boolean;
  rejectionReason?: string | null;
};

export function CmsForm({ action, moduleKey, recordId, returnTo, fields, categories, relations, initial, canSubmit, rejectionReason }: Props) {
  const [state, formAction] = useActionState(action, {} as SaveState);
  const value = (name: string) => state.values?.[name] ?? initial[name] ?? '';
  const err = (name: string) => state.fieldErrors?.[name];

  return (
    <form action={formAction} className="cm-form">
      <input type="hidden" name="module" value={moduleKey} />
      <input type="hidden" name="id" value={recordId ?? ''} />
      <input type="hidden" name="returnTo" value={returnTo} />

      {rejectionReason ? (
        <p className="cm-alert cm-alert-error cm-wide" role="status">
          <strong>Returned for changes:</strong> {rejectionReason}
        </p>
      ) : null}
      {state.error ? (
        <p className="cm-alert cm-alert-error cm-wide" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="cm-grid">
        {fields.map((f) => {
          const id = `f-${f.name}`;
          const describedBy = [f.help ? `${id}-help` : '', err(f.name) ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
          const common = {
            id,
            name: f.name,
            'aria-invalid': err(f.name) ? true : undefined,
            'aria-describedby': describedBy,
          } as const;
          return (
            <div key={f.name} className={`cm-field${f.wide ? ' cm-wide' : ''}${f.type === 'checkbox' ? ' cm-field-check' : ''}`}>
              {f.type === 'checkbox' ? (
                <label htmlFor={id} className="cm-check">
                  <input {...common} type="checkbox" defaultChecked={value(f.name) === 'on'} />
                  <span>{f.label}</span>
                </label>
              ) : (
                <>
                  <label htmlFor={id}>
                    {f.label}
                    {f.required ? (
                      <span className="cm-req" aria-hidden="true">
                        {' '}
                        *
                      </span>
                    ) : null}
                    {f.required ? <span className="cm-sr"> (required)</span> : null}
                  </label>
                  {f.type === 'textarea' || f.type === 'lines' ? (
                    <textarea {...common} rows={f.rows ?? 4} maxLength={f.max} required={f.required} defaultValue={value(f.name)} />
                  ) : f.type === 'select' ? (
                    <select {...common} required={f.required} defaultValue={value(f.name)}>
                      {!f.required ? <option value="">Not set</option> : null}
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'category' ? (
                    <select {...common} required={f.required} defaultValue={value(f.name)}>
                      <option value="">None</option>
                      {(relations?.[f.name] ?? categories).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'datetime' ? (
                    <input {...common} type="datetime-local" required={f.required} defaultValue={value(f.name)} />
                  ) : f.type === 'image' || f.type === 'document' ? (
                    <div className="cm-file">
                      {value(f.name) ? (
                        <p className="cm-row-note">Current file: <span className="cm-path">{value(f.name)}</span></p>
                      ) : (
                        <p className="cm-row-note">No file yet.</p>
                      )}
                      <input type="hidden" name={f.name} value={value(f.name)} />
                      <input
                        id={id}
                        name={`${f.name}__file`}
                        type="file"
                        accept={f.type === 'document' ? 'application/pdf,.pdf' : 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'}
                        aria-invalid={err(f.name) ? true : undefined}
                        aria-describedby={describedBy}
                      />
                      {value(f.name) ? (
                        <label className="cm-check cm-remove">
                          <input type="checkbox" name={`${f.name}__remove`} />
                          <span>Remove the current file</span>
                        </label>
                      ) : null}
                    </div>
                  ) : f.type === 'number' ? (
                    <input {...common} type="number" step={1} min={f.min} max={f.max} required={f.required} defaultValue={value(f.name)} />
                  ) : (
                    <input {...common} type="text" maxLength={f.max} required={f.required} placeholder={f.placeholder} defaultValue={value(f.name)} />
                  )}
                </>
              )}
              {f.help ? (
                <p id={`${id}-help`} className="cm-help">
                  {f.help}
                </p>
              ) : null}
              {err(f.name) ? (
                <p id={`${id}-err`} className="cm-field-error">
                  {err(f.name)}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="cm-form-actions">
        <SubmitButton name="intent" value="draft" className="cm-btn cm-btn-neutral" pendingText="Saving...">
          Save draft
        </SubmitButton>
        {canSubmit ? (
          <SubmitButton name="intent" value="submit" className="cm-btn cm-btn-primary" pendingText="Saving...">
            Save and submit for approval
          </SubmitButton>
        ) : null}
        <Link href={returnTo} className="cm-btn cm-btn-ghost">
          Cancel
        </Link>
      </div>
    </form>
  );
}
