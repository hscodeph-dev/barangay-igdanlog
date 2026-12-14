import Link from 'next/link';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { StatusBadge } from '@/components/cms/status-badge';
import { fmtDate } from '@/components/cms/format';
import type { CmsModuleDef } from '@/lib/cms/registry';
import type { CmsRow } from '@/lib/cms/data';
import { actionMeta, isScheduled, modulePermissions, type CmsCaps } from '@/lib/cms/workflow';
import { listConfigOf } from '@/lib/cms/registry';

export type TransitionAction = (formData: FormData) => void | Promise<void>;

export function CmsTable({
  def,
  rows,
  caps,
  userId,
  names,
  categories,
  returnTo,
  keep,
  transition,
}: {
  def: CmsModuleDef;
  rows: CmsRow[];
  caps: CmsCaps;
  userId: string;
  names: Map<string, string>;
  categories: Map<string, string>;
  returnTo: string;
  keep: { q: string; status: string; page: number };
  transition: TransitionAction;
}) {
  return (
    <div className="cm-table-wrap">
      <table className="cm-table">
        <caption className="cm-sr">{def.title} list</caption>
        <thead>
          <tr>
            <th scope="col">Title</th>
            <th scope="col">Category</th>
            <th scope="col">Created by</th>
            <th scope="col">Status</th>
            <th scope="col">Created</th>
            <th scope="col">Updated</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const createdBy = row.created_by ?? null;
            const perms = modulePermissions(def.flow ?? 'review', row.publication_status, createdBy, userId, caps);
            const creator =
              createdBy === userId ? 'You' : (createdBy && names.get(createdBy)) || (createdBy ? 'Staff member' : '-');
            const hidden = {
              module: def.key,
              id: row.id,
              returnTo,
              q: keep.q,
              status: keep.status,
              page: String(keep.page),
            };
            return (
              <tr key={row.id}>
                <td data-label="Title">
                  <Link className="cm-title-link" href={`${returnTo}?view=${row.id}`}>
                    {row.title}
                  </Link>
                  {row.publication_status === 'rejected' && row.rejection_reason ? (
                    <small className="cm-row-note">Returned: {row.rejection_reason}</small>
                  ) : null}
                </td>
                <td data-label={listConfigOf(def).badge ? 'Section' : 'Category'}>{row.badge || (row.category_id && categories.get(row.category_id)) || '-'}</td>
                <td data-label="Created by">{creator}</td>
                <td data-label="Status">
                  <StatusBadge status={row.publication_status} scheduled={isScheduled(row.publication_status, row.publish_at)} />
                </td>
                <td data-label="Created">{listConfigOf(def).hasCreatedAt ? fmtDate(row.created_at ?? null) : '-'}</td>
                <td data-label="Updated">{fmtDate(row.updated_at)}</td>
                <td data-label="Actions">
                  <div className="cm-actions">
                    <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?view=${row.id}`}>
                      View
                    </Link>
                    {perms.edit ? (
                      <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?edit=${row.id}`}>
                        Edit
                      </Link>
                    ) : null}
                    {row.publication_status === 'published' && row.slug ? (
                      <a className="cm-btn cm-btn-ghost cm-btn-sm" href={def.publicHref(row.slug)} target="_blank" rel="noopener noreferrer">
                        Open on website
                      </a>
                    ) : null}
                    {perms.actions.map((a) => (
                      <ConfirmAction
                        key={a}
                        action={transition}
                        fields={{ ...hidden, action: a }}
                        label={actionMeta[a].label}
                        tone={actionMeta[a].tone}
                        confirm={actionMeta[a].confirm}
                        needsReason={actionMeta[a].needsReason}
                        compact
                      />
                    ))}
                    {perms.waitingForOtherReviewer ? <small className="cm-row-note">Waiting for another reviewer</small> : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  total,
  pageSize,
  hrefFor,
}: {
  page: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav className="cm-pagination" aria-label="Pagination">
      <p>
        Showing {from} to {to} of {total}
      </p>
      <div>
        {page > 1 ? (
          <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page - 1)} rel="prev">
            Previous
          </Link>
        ) : null}
        <span className="cm-page-now">
          Page {page} of {pages}
        </span>
        {page < pages ? (
          <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page + 1)} rel="next">
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
