import { statusLabels, type CmsStatus } from '@/lib/cms/workflow';

export function StatusBadge({ status, scheduled = false }: { status: CmsStatus; scheduled?: boolean }) {
  return (
    <span className={`cm-badge cm-badge-${status}`}>
      {statusLabels[status]}
      {scheduled ? <span className="cm-badge-note"> (scheduled)</span> : null}
    </span>
  );
}
