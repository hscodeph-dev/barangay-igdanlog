# Account fixes: Approve and Delete

## Root causes
1. **Delete shows an error.** The server has no `SUPABASE_SERVICE_ROLE_KEY` set (the error screen in your
   screenshot is the missing setting, not a code bug). Deleting a login account needs that key.
   **Fix:** add it on the server (see below). The site now shows a clear message instead of a crash.
2. **Approve does nothing.** The Role dropdown started on a disabled "Choose a role" option and was marked
   required, so the browser blocked the submit without a visible message when the account had no role yet.
   **Fix:** the dropdown can now be left on "Choose a role", and the server shows "Choose a role before
   approving this account." when no role is picked.

## Set the service key (required for Delete)
- Supabase: Project Settings, API, copy the **service_role** key (keep it secret).
- Local: add `SUPABASE_SERVICE_ROLE_KEY=...` to `.env.local`, then stop and start `npm run dev`.
- Online: Vercel, Project Settings, Environment Variables: add `SUPABASE_SERVICE_ROLE_KEY` (server only,
  never with a `NEXT_PUBLIC_` prefix), then redeploy.

## Install
Copy `src` (replaces `src/components/cms/user-screens.tsx`, `src/app/admin/user-actions.ts`,
`src/lib/cms/messages.ts`) and `tests/unit/account-fixes.test.ts`.
Run `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npx vitest run`.

## Tests actually run
- Unit tests pass (16 files), type check, lint and build pass. The database is unchanged.

## Not tested (be honest)
- Approve and Delete were not run against your live Supabase project. Please test both after setting the key.
- Delete removes the login account; related records follow the existing database rules. Check that
  activity log entries referring to the account do not block the delete.

## Not included yet (needs a decision before building)
The rest of the request is a larger change and I have not built it in this step:
- **Add New User and Add New Super Admin** forms, with the Super Admin role restricted to existing Super Admins.
- **Real-time notification bell** with a dropdown, unread badge, mark-as-read and "Mark All as Read"
  (needs a database notification table and live updates).
- **Super Admin self-approval of website content.** This reverses the two-person publishing rule you chose in
  Phase 16.2.2 (decision 1: a different person must approve). Please confirm you want to change that rule.
  Regular admins would still need another approver.
