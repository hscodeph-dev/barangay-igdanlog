-- Approve a registered, email-verified account and give it a role.
-- Run ONLY in the trusted Supabase SQL Editor, never from the app.
--
-- Use this until the Super Admin user-management screen exists (Phase 16.2.10).
-- It does what public.review_account() does, without needing a signed-in Super Admin.
--
-- Typical use: create a second approver (role barangay_admin) so that content created
-- by the Super Admin can be approved by a different person (two-person publishing rule).
--
-- Before running:
--   1. The person signs up on /admin/signup and confirms their email.
--   2. Replace the email and role below.
do $$
declare
  target_email constant text := 'person@example.com';
  target_role  constant text := 'barangay_admin';  -- barangay_admin | barangay_official | sk_admin | sk_official | content_editor
  uid uuid;
  rid uuid;
begin
  if lower(target_email) like '%@example.com' then
    raise exception 'Replace the placeholder email';
  end if;
  if target_role not in ('barangay_admin','barangay_official','sk_admin','sk_official','content_editor') then
    raise exception 'Invalid role (Super Admin cannot be assigned here)';
  end if;

  select id into uid from auth.users
   where lower(email) = lower(target_email) and email_confirmed_at is not null;
  if uid is null then
    raise exception 'No verified Auth user with this email';
  end if;

  select id into rid from public.roles where name = target_role;
  if rid is null then raise exception 'Role % not found', target_role; end if;

  perform 1 from public.profiles where id = uid for update;
  if not found then raise exception 'Profile missing'; end if;

  delete from public.user_roles where user_id = uid;
  insert into public.user_roles (user_id, role_id) values (uid, rid);
  update public.profiles set account_status = 'active' where id = uid;

  insert into public.account_approvals (user_id, reviewer_id, decision, reason)
  values (uid, null, 'approved', 'Approved from the SQL Editor');
  insert into public.activity_logs (action, target_id, details)
  values ('account.approved', uid, jsonb_build_object('role', target_role, 'via', 'sql_editor'));
end
$$;
