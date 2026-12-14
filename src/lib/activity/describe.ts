// Plain-language labels for the activity log. Unknown actions are shown as written, with dots as spaces.
const LABEL: Record<string, string> = {
  'account.approved': 'Account approved', 'account.rejected': 'Application rejected', 'account.suspended': 'Account suspended',
  'account.reactivated': 'Account reactivated', 'account.role': 'Role changed', 'account.modules': 'Module access changed',
  'account.profile': 'Name changed', 'account.sessions_revoked': 'Signed out everywhere', 'account.delete': 'Deletion requested',
  'account.created': 'Account created', 'account.super_created': 'Super Admin created', 'account.registered': 'New registration',
  'account.awaiting_approval': 'Awaiting approval', 'cms.submit': 'Submitted for review', 'cms.approve': 'Approved',
  'cms.publish': 'Published', 'cms.reject': 'Returned', 'cms.archive': 'Archived', 'cms.revert': 'Returned to draft',
  'cms.delete': 'Deleted', 'cms.save': 'Saved', 'activity.cleared': 'Activity log cleared',
};

export function actionLabel(action: string): string {
  return LABEL[action] ?? action.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

// A short description from the record's details (never the personal details themselves).
export function describeDetails(details: unknown): string {
  if (!details || typeof details !== 'object') return '';
  const d = details as Record<string, unknown>;
  if (typeof d.to === 'string') return `to ${d.to}`;
  if (typeof d.table === 'string') return d.table.replace(/_/g, ' ');
  if (typeof d.count === 'number') return `${d.count} item${d.count === 1 ? '' : 's'}`;
  return '';
}
