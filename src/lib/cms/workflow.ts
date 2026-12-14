// Pure rules for the content workflow. They mirror the database functions
// cms_save and cms_transition so the screen only offers actions the database
// will accept. The database remains the real enforcer.

export type CmsStatus = 'draft' | 'pending_review' | 'approved' | 'published' | 'rejected' | 'archived';
export type CmsAction = 'submit' | 'approve' | 'publish' | 'reject' | 'revert' | 'archive' | 'delete';
export type CmsCaps = { draft: boolean; approve: boolean; publish: boolean };

export const statusLabels: Record<CmsStatus, string> = {
  draft: 'Draft',
  pending_review: 'Pending review',
  approved: 'Approved',
  published: 'Published',
  rejected: 'Rejected',
  archived: 'Archived',
};
export const statusList = Object.keys(statusLabels) as CmsStatus[];

export function isStatus(value: unknown): value is CmsStatus {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(statusLabels, value);
}

export type ActionMeta = {
  label: string;
  tone: 'primary' | 'neutral' | 'danger';
  confirm?: string;       // when set, a confirmation dialog is shown
  needsReason?: boolean;  // when true, the dialog asks for a reason
  notice: string;         // notice code shown after success
};

export const actionMeta: Record<CmsAction, ActionMeta> = {
  submit: { label: 'Submit for approval', tone: 'primary', notice: 'submitted' },
  approve: { label: 'Approve', tone: 'primary', notice: 'approved' },
  publish: {
    label: 'Publish',
    tone: 'primary',
    confirm: 'Publish this item? Once published it appears on the public website.',
    notice: 'published',
  },
  reject: {
    label: 'Reject',
    tone: 'danger',
    confirm: 'Reject this item and send it back to its author. Explain what needs to change.',
    needsReason: true,
    notice: 'rejected',
  },
  revert: {
    label: 'Return to draft',
    tone: 'neutral',
    confirm: 'Return this item to draft? If it is published, it will disappear from the public website.',
    notice: 'reverted',
  },
  archive: {
    label: 'Archive',
    tone: 'neutral',
    confirm: 'Archive this item? Archived items are not shown on the public website.',
    notice: 'archived',
  },
  delete: {
    label: 'Delete',
    tone: 'danger',
    confirm: 'Delete this item permanently? This cannot be undone.',
    notice: 'deleted',
  },
};

export const allActions = Object.keys(actionMeta) as CmsAction[];
export function isAction(value: unknown): value is CmsAction {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(actionMeta, value);
}

export type RowPermissions = {
  edit: boolean;
  actions: CmsAction[];
  /** true when the item is waiting for a reviewer but the current user wrote it */
  waitingForOtherReviewer: boolean;
};

/**
 * What may this user do with this item?
 * createdBy may be null for content that existed before ownership was recorded.
 */
export function rowPermissions(
  status: CmsStatus,
  createdBy: string | null,
  userId: string,
  caps: CmsCaps,
): RowPermissions {
  const isCreator = createdBy !== null && createdBy === userId;
  const editableStatus = status === 'draft' || status === 'rejected';
  const mayWorkOn = caps.draft && (caps.approve || isCreator);

  const edit = editableStatus && mayWorkOn;
  const actions: CmsAction[] = [];

  if (editableStatus && mayWorkOn) actions.push('submit');
  if (status === 'pending_review' && caps.approve && !isCreator) actions.push('approve');
  if ((status === 'pending_review' || status === 'approved') && caps.approve && caps.publish && !isCreator) {
    actions.push('publish');
  }
  if (status === 'pending_review' && caps.approve) actions.push('reject');
  if (status !== 'draft' && caps.approve) actions.push('revert');
  if (status !== 'archived' && (caps.approve || (isCreator && editableStatus && caps.draft))) actions.push('archive');
  if (
    (status === 'draft' || status === 'rejected' || status === 'archived') &&
    (caps.approve || (isCreator && caps.draft))
  ) {
    actions.push('delete');
  }

  return {
    edit,
    actions,
    waitingForOtherReviewer: status === 'pending_review' && isCreator && !actions.includes('approve'),
  };
}

/** A published item whose publish date is still in the future is only scheduled. */
export function isScheduled(status: CmsStatus, publishAt: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (status !== 'published' || !publishAt) return false;
  const t = Date.parse(publishAt);
  return !Number.isNaN(t) && t > nowMs;
}

/**
 * Actions for website-management items (homepage sections, items), which use the
 * simple flow: draft <-> published, and archive. Mirrors cms_transition's simple flow.
 */
export function simpleRowActions(status: CmsStatus, caps: CmsCaps): CmsAction[] {
  if (!caps.approve) return [];
  const actions: CmsAction[] = [];
  if (status === 'draft' || status === 'archived') actions.push('publish');
  if (status !== 'draft') actions.push('revert');
  if (status !== 'archived') actions.push('archive');
  return actions;
}

export type Flow = 'review' | 'simple';

/**
 * Permissions for one item, depending on its module's workflow.
 * Review flow: the two-person rules (rowPermissions). Simple flow: website management
 * (simpleRowActions), where editing is allowed and a published text returns to draft by itself.
 */
export function modulePermissions(flow: Flow, status: CmsStatus, createdBy: string | null, userId: string, caps: CmsCaps): RowPermissions {
  if (flow === 'review') return rowPermissions(status, createdBy, userId, caps);
  const actions = simpleRowActions(status, caps);
  if (status !== 'published' && caps.approve) actions.push('delete');
  return { edit: caps.draft, actions, waitingForOtherReviewer: false };
}
