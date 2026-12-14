import Link from 'next/link';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { StatusBadge } from '@/components/cms/status-badge';
import { fmtDateTime } from '@/components/cms/format';
import type { TransitionAction } from '@/components/cms/cms-table';
import type { CmsModuleDef } from '@/lib/cms/registry';
import { actionMeta, isScheduled, modulePermissions, type CmsCaps, type CmsStatus } from '@/lib/cms/workflow';
import { listConfigOf } from '@/lib/cms/registry';

/** Read-only view of one item. All values are rendered as plain text (React escapes them). */
export function RecordView({
  def,
  record,
  caps,
  userId,
  categories,
  returnTo,
  transition,
}: {
  def: CmsModuleDef;
  record: Record<string, unknown>;
  caps: CmsCaps;
  userId: string;
  categories: Map<string, string>;
  returnTo: string;
  transition: TransitionAction;
}) {
  const status = record.publication_status as CmsStatus;
  const createdBy = typeof record.created_by === 'string' ? record.created_by : null;
  const perms = modulePermissions(def.flow ?? 'review', status, createdBy, userId, caps);
  const id = String(record.id);
  const show = (f: CmsModuleDef['fields'][number]): string => {
    const v = record[f.name];
    if (v === null || v === undefined || v === '') return '-';
    if (Array.isArray(v)) return v.length ? v.map((x, i) => `${i + 1}. ${String(x)}`).join('\n') : '-';
    switch (f.type) {
      case 'checkbox':
        return v === true ? 'Yes' : 'No';
      case 'datetime':
        return fmtDateTime(String(v));
      case 'category':
        return categories.get(String(v)) ?? '-';
      case 'select':
        return f.options?.find((o) => o.value === v)?.label ?? String(v);
      default:
        return String(v);
    }
  };

  return (
    <section className="d15-panel cm-view">
      <div className="cm-view-head">
        <h2>{String(record[listConfigOf(def).titleColumn] ?? def.singular)}</h2>
        <StatusBadge status={status} scheduled={isScheduled(status, typeof record.publish_at === 'string' ? record.publish_at : null)} />
      </div>
      {status === 'rejected' && typeof record.rejection_reason === 'string' && record.rejection_reason ? (
        <p className="cm-alert cm-alert-error" role="status">
          <strong>Returned for changes:</strong> {record.rejection_reason}
        </p>
      ) : null}
      <dl className="cm-dl">
        {def.fields
          .filter((f) => f.name !== 'title')
          .map((f) => (
            <div key={f.name} className={f.type === 'textarea' ? 'cm-dl-wide' : undefined}>
              <dt>{f.label}</dt>
              <dd>{show(f)}</dd>
            </div>
          ))}
        <div>
          <dt>Created</dt>
          <dd>{fmtDateTime(String(record.created_at ?? ''))}</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>{fmtDateTime(String(record.updated_at ?? ''))}</dd>
        </div>
      </dl>
      <div className="cm-actions cm-view-actions">
        <Link className="cm-btn cm-btn-ghost" href={returnTo}>
          Back to the list
        </Link>
        {perms.edit ? (
          <Link className="cm-btn cm-btn-ghost" href={`${returnTo}?edit=${id}`}>
            Edit
          </Link>
        ) : null}
        {status === 'published' && typeof record.slug === 'string' ? (
          <a className="cm-btn cm-btn-ghost" href={def.publicHref(record.slug)} target="_blank" rel="noopener noreferrer">
            Open on website
          </a>
        ) : null}
        {perms.actions.map((a) => (
          <ConfirmAction
            key={a}
            action={transition}
            fields={{ module: def.key, id, action: a, returnTo }}
            label={actionMeta[a].label}
            tone={actionMeta[a].tone}
            confirm={actionMeta[a].confirm}
            needsReason={actionMeta[a].needsReason}
          />
        ))}
        {perms.waitingForOtherReviewer ? <small className="cm-row-note">Waiting for another reviewer</small> : null}
      </div>
    </section>
  );
}
