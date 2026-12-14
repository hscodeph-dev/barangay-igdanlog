import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ConfirmAction } from '@/components/cms/confirm-action';
import { SubmitButton } from '@/components/cms/submit-button';
import { Notice } from '@/components/cms/notice';
import { CmsState } from '@/components/cms/states';
import { fmtDateTime } from '@/components/cms/format';
import { changeRole, deleteAccount, endSessions, inviteAccount, reviewAccount, saveModules, saveName, sendPasswordReset } from '@/app/admin/user-actions';
import { AddAccountDialog } from '@/components/cms/add-account-dialog';
import { loadStaffNames, parsePage } from '@/lib/cms/data';
import { isUuid } from '@/lib/cms/forms';
import type { CmsModuleDef } from '@/lib/cms/registry';

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const PAGE = 20;
const ROLES: [string, string][] = [
  ['barangay_admin', 'Barangay Admin'], ['barangay_official', 'Barangay Official'], ['sk_admin', 'SK Admin'],
  ['sk_official', 'SK Official'], ['content_editor', 'Content Editor'],
];
const MODULES = ['Announcements', 'News & Updates', 'Events', 'Photo Management', 'Video Management'];
const STATUS_LABEL: Record<string, string> = { pending: 'Pending', active: 'Active', rejected: 'Rejected', suspended: 'Suspended' };
const ROLE_LABEL = Object.fromEntries([['super_admin', 'Super Admin'], ...ROLES]) as Record<string, string>;

type UserRow = {
  id: string; full_name: string; email: string; account_status: string; role_name: string | null;
  email_confirmed: boolean; created_at: string; last_sign_in_at: string | null; total?: number;
};

function Header({ title, description }: { title: string; description: string }) {
  return (<div className="d15-greeting"><div><h1>{title}</h1><p>{description}</p></div></div>);
}

// The placeholder is selectable (not disabled) and the field is not required by the browser,
// so the server can explain a missing role instead of the click silently doing nothing.
function RoleSelect({ name, value, withSuper = false }: { name: string; value?: string | null; withSuper?: boolean }) {
  return (
    <select name={name} defaultValue={value ?? ''}>
      <option value="">Choose a role</option>
      {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      {withSuper ? <option value="super_admin">Super Admin (full access)</option> : null}
    </select>
  );
}

/** Accounts, with search, filters and one account at a time. */
export async function UsersPanel({ def, returnTo, backHref, searchParams }: { def: CmsModuleDef; returnTo: string; backHref: string; searchParams: Params }) {
  const client = await createClient();
  const { data: { user: me } } = await client.auth.getUser();
  const q = (one(searchParams.q) ?? '').trim().slice(0, 80);
  const statusParam = one(searchParams.status) ?? def.presetStatus ?? '';
  const status = ['pending', 'active', 'rejected', 'suspended'].includes(statusParam) ? statusParam : '';
  const roleParam = one(searchParams.role) ?? '';
  const role = ROLES.some(([v]) => v === roleParam) ? roleParam : '';
  const page = parsePage(one(searchParams.page));

  const list = await client.rpc('admin_user_list', {
    p_status: status || null,
    p_role: role || null,
    p_q: q || null,
    p_offset: (page - 1) * PAGE,
    p_limit: PAGE,
  });
  if (list.error) {
    const denied = /not authorized/i.test(list.error.message);
    return (
      <>
        <Header title={def.title} description={def.description} />
        {denied ? (
          <CmsState variant="unauthorized" text="Only the Super Admin, signed in with two-step verification, can manage accounts." backHref={backHref} />
        ) : (
          <CmsState variant="error" backHref={backHref} />
        )}
      </>
    );
  }
  const rows = (list.data ?? []) as UserRow[];
  const total = Number(rows[0]?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const viewId = one(searchParams.view);
  let detail: UserRow | null = null;
  let modules: string[] = [];
  if (viewId && isUuid(viewId)) {
    const found = await client.rpc('admin_user_detail', { p_user: viewId });
    detail = ((found.data ?? []) as UserRow[])[0] ?? null;
    if (detail?.role_name === 'content_editor') {
      const assigned = await client.from('dashboard_module_assignments').select('module_key').eq('user_id', viewId);
      modules = ((assigned.data ?? []) as { module_key: string }[]).map((m) => m.module_key);
    }
  }

  const hrefFor = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (role) params.set('role', role);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `${returnTo}?${qs}` : returnTo;
  };

  return (
    <>
      <Header title={def.title} description={def.description} />
      <Notice searchParams={searchParams} />

      {detail ? <AccountDetail user={detail} isMe={detail.id === me?.id} returnTo={returnTo} modules={modules} /> : null}

      <div className="ac-top"><AddAccountDialog returnTo={returnTo} /></div>
      <section className="d15-panel">
        <h2>Invite a person</h2>
        <p className="cm-row-note">They receive an email to set a password. The account waits as pending until you approve it and give it a role.</p>
        <form action={inviteAccount} className="cm-toolbar">
          <input type="hidden" name="returnTo" value={returnTo} />
          <div className="cm-toolbar-field"><label htmlFor="inv-name">Full name</label><input id="inv-name" name="fullName" type="text" required minLength={2} maxLength={120} /></div>
          <div className="cm-toolbar-field"><label htmlFor="inv-email">Email address</label><input id="inv-email" name="email" type="email" required maxLength={254} /></div>
          <div className="cm-toolbar-buttons"><SubmitButton className="cm-btn cm-btn-primary" pendingText="Sending...">Send invitation</SubmitButton></div>
        </form>
      </section>

      <section className="d15-panel cm-list">
        <form method="get" action={returnTo} className="cm-toolbar" role="search">
          <div className="cm-toolbar-field"><label htmlFor="usr-q">Search by name or email</label><input id="usr-q" name="q" type="search" defaultValue={q} maxLength={80} /></div>
          <div className="cm-toolbar-field"><label htmlFor="usr-status">Status</label>
            <select id="usr-status" name="status" defaultValue={status}>
              <option value="">All statuses</option>
              {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="cm-toolbar-field"><label htmlFor="usr-role">Role</label>
            <select id="usr-role" name="role" defaultValue={role}>
              <option value="">All roles</option>
              {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div className="cm-toolbar-buttons"><button type="submit" className="cm-btn cm-btn-primary">Filter</button></div>
        </form>

        {rows.length === 0 ? <CmsState variant="empty" text="No accounts match the search or filter." /> : (
          <>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <caption className="cm-sr">Accounts</caption>
                <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Email confirmed</th><th scope="col">Last sign-in</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td data-label="Name">{r.full_name || '-'}{r.id === me?.id ? <small className="cm-row-note"> (you)</small> : null}</td>
                      <td data-label="Email">{r.email}</td>
                      <td data-label="Role">{r.role_name ? ROLE_LABEL[r.role_name] ?? r.role_name : 'No role yet'}</td>
                      <td data-label="Status"><span className={`cm-badge ${r.account_status === 'active' ? 'cm-badge-published' : r.account_status === 'pending' ? 'cm-badge-pending_review' : 'cm-badge-rejected'}`}>{STATUS_LABEL[r.account_status] ?? r.account_status}</span></td>
                      <td data-label="Email confirmed">{r.email_confirmed ? 'Yes' : 'No'}</td>
                      <td data-label="Last sign-in">{r.last_sign_in_at ? fmtDateTime(r.last_sign_in_at) : 'Never'}</td>
                      <td data-label="Actions"><Link className="cm-btn cm-btn-ghost cm-btn-sm" href={`${returnTo}?view=${r.id}`}>Manage</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="cm-pagination" aria-label="Pagination">
              <p>Page {page} of {pages} ({total} accounts)</p>
              <div>
                {page > 1 ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page - 1)} rel="prev">Previous</Link> : null}
                {page < pages ? <Link className="cm-btn cm-btn-ghost cm-btn-sm" href={hrefFor(page + 1)} rel="next">Next</Link> : null}
              </div>
            </nav>
          </>
        )}
      </section>
    </>
  );
}

function AccountDetail({ user, isMe, returnTo, modules }: { user: UserRow; isMe: boolean; returnTo: string; modules: string[] }) {
  const base = { returnTo, userId: user.id };
  const status = user.account_status;
  return (
    <section className="d15-panel cm-view" aria-labelledby="acct-title">
      <div className="cm-view-head">
        <h2 id="acct-title">{user.full_name || user.email}</h2>
        <span className="cm-badge cm-badge-draft">{STATUS_LABEL[status] ?? status}</span>
      </div>
      <dl className="cm-dl">
        <div><dt>Email</dt><dd>{user.email}</dd></div>
        <div><dt>Role</dt><dd>{user.role_name ? ROLE_LABEL[user.role_name] ?? user.role_name : 'No role yet'}</dd></div>
        <div><dt>Email confirmed</dt><dd>{user.email_confirmed ? 'Yes' : 'No'}</dd></div>
        <div><dt>Created</dt><dd>{fmtDateTime(user.created_at)}</dd></div>
        <div><dt>Last sign-in</dt><dd>{user.last_sign_in_at ? fmtDateTime(user.last_sign_in_at) : 'Never'}</dd></div>
      </dl>
      {isMe ? <p className="cm-alert cm-alert-ok" role="status">This is your own account. Other Super Admins manage it, so you cannot change your own status, role or sessions here.</p> : null}

      <div className="cm-split">
        <div>
          <h3>Name</h3>
          <form action={saveName} className="cm-inline-result">
            <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
            <label htmlFor="acct-name" className="cm-sr">Full name</label>
            <input id="acct-name" name="fullName" type="text" defaultValue={user.full_name} required minLength={2} maxLength={120} />
            <SubmitButton className="cm-btn cm-btn-neutral cm-btn-sm" pendingText="Saving...">Save name</SubmitButton>
          </form>

          {!isMe && (status === 'pending' || status === 'rejected' || status === 'suspended') ? (
            <>
              <h3>{status === 'suspended' ? 'Reactivate' : 'Approve'}</h3>
              <form action={reviewAccount} className="cm-form">
                <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
                <input type="hidden" name="decision" value={status === 'suspended' ? 'reactivated' : 'approved'} />
                <div className="cm-field"><label htmlFor="ap-role">Role</label><RoleSelect name="role" value={user.role_name} /></div>
                <SubmitButton className="cm-btn cm-btn-primary" pendingText="Saving...">{status === 'suspended' ? 'Reactivate account' : 'Approve account'}</SubmitButton>
              </form>
              {status === 'pending' ? (
                <form action={reviewAccount} className="cm-form">
                  <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="decision" value="rejected" />
                  <div className="cm-field"><label htmlFor="rj-reason">Reason (optional)</label><input id="rj-reason" name="reason" type="text" maxLength={500} /></div>
                  <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Reject application</SubmitButton>
                </form>
              ) : null}
            </>
          ) : null}

          {!isMe && status === 'active' ? (
            <form action={reviewAccount} className="cm-form">
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
              <input type="hidden" name="decision" value="suspended" />
              <div className="cm-field"><label htmlFor="sp-reason">Reason for suspending (optional)</label><input id="sp-reason" name="reason" type="text" maxLength={500} /></div>
              <SubmitButton className="cm-btn cm-btn-danger" pendingText="Saving...">Suspend account</SubmitButton>
            </form>
          ) : null}
        </div>

        <div>
          {!isMe && user.role_name ? (
            <form action={changeRole} className="cm-form">
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
              <div className="cm-field"><label htmlFor="cr-role">Change role</label><RoleSelect name="role" value={user.role_name} withSuper /></div>
              <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Save role</SubmitButton>
            </form>
          ) : null}

          {!isMe && user.role_name === 'content_editor' ? (
            <form action={saveModules} className="cm-form">
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
              <fieldset className="cm-check-group">
                <legend>Modules this editor may use</legend>
                {MODULES.map((m) => (
                  <label key={m} className="cm-check"><input type="checkbox" name="module" value={m} defaultChecked={modules.includes(m)} /><span>{m}</span></label>
                ))}
              </fieldset>
              <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Saving...">Save modules</SubmitButton>
            </form>
          ) : null}

          <h3>Security</h3>
          <div className="cm-actions">
            <form action={sendPasswordReset}>
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} /><input type="hidden" name="email" value={user.email} />
              <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Sending...">Send password reset</SubmitButton>
            </form>
            {!isMe ? (
              <form action={endSessions}>
                <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="userId" value={user.id} />
                <SubmitButton className="cm-btn cm-btn-neutral" pendingText="Signing out...">Sign out everywhere</SubmitButton>
              </form>
            ) : null}
            {!isMe ? (
              <ConfirmAction action={deleteAccount} fields={{ ...base }} label="Delete account" tone="danger" confirm="Delete this login account permanently? The person will no longer be able to sign in. This cannot be undone." />
            ) : null}
          </div>
          <p className="cm-row-note">A password is never shown to anyone. A reset sends a link by email to the account holder.</p>
        </div>
      </div>
      <p><Link className="cm-link" href={returnTo}>Close</Link></p>
    </section>
  );
}

const ACTION_LABEL: Record<string, string> = {
  'account.approved': 'Account approved', 'account.rejected': 'Application rejected', 'account.suspended': 'Account suspended',
  'account.reactivated': 'Account reactivated', 'account.role': 'Role changed', 'account.modules': 'Module access changed',
  'account.profile': 'Name changed', 'account.sessions_revoked': 'Signed out everywhere', 'account.delete': 'Deletion requested',
};

/** Recent account actions, newest first. Only the Super Admin can read the log (database rule). */
export async function ActivityPanel({ def, backHref, searchParams }: { def: CmsModuleDef; backHref: string; searchParams: Params }) {
  const client = await createClient();
  const { data, error } = await client.from('activity_logs').select('id,actor_id,action,target_id,created_at').like('action', 'account.%').order('created_at', { ascending: false }).limit(50);
  if (error) return (<><Header title={def.title} description={def.description} /><CmsState variant="unauthorized" text="Only the Super Admin can read the activity log." backHref={backHref} /></>);
  const rows = (data ?? []) as { id: string; actor_id: string | null; action: string; target_id: string | null; created_at: string }[];
  const names = await loadStaffNames(client, [...rows.map((r) => r.actor_id), ...rows.map((r) => r.target_id)]);
  return (
    <>
      <Header title={def.title} description={def.description} />
      <Notice searchParams={searchParams} />
      <section className="d15-panel cm-list">
        {rows.length === 0 ? <CmsState variant="empty" text="No account activity yet." /> : (
          <div className="cm-table-wrap">
            <table className="cm-table">
              <caption className="cm-sr">Account activity</caption>
              <thead><tr><th scope="col">When</th><th scope="col">Action</th><th scope="col">By</th><th scope="col">Account</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="When">{fmtDateTime(r.created_at)}</td>
                    <td data-label="Action">{ACTION_LABEL[r.action] ?? r.action}</td>
                    <td data-label="By">{r.actor_id ? names.get(r.actor_id) ?? 'Staff member' : '-'}</td>
                    <td data-label="Account">{r.target_id ? names.get(r.target_id) ?? 'Account' : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="cm-row-note">Showing the latest 50 account actions. Content and inquiry actions are logged too and are shown in their own modules.</p>
      </section>
    </>
  );
}
