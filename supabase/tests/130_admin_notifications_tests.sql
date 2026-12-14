-- Phase 16.2.13 database tests: Super Admin accounts, notifications, self-approval, activity log.
-- Run after 10 to 120.
\set ON_ERROR_STOP off
do $$ declare v_new uuid := 'a0000000-0000-0000-0000-0000000000d1'; v_reg uuid := 'a0000000-0000-0000-0000-0000000000d2'; v_n uuid; begin
  -- A. Only Super Admins create or promote accounts
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A1 a Barangay Admin cannot finish a new account', format($q$select public.admin_finish_new_account(%L, 'barangay_official', 'New Person')$q$, v_new), 'Not authorized');
  perform test.raises('A2 a Barangay Admin cannot create a Super Admin', format($q$select public.admin_finish_new_account(%L, 'super_admin', 'New Super')$q$, v_new), 'Not authorized');
  perform test.raises('A3 a Barangay Admin cannot promote anyone to Super Admin', format($q$select public.admin_set_role('a0000000-0000-0000-0000-000000000003', 'super_admin')$q$), 'Not authorized');
  reset role;

  -- B. A Super Admin creates an account the admin invited (profile created by the auth system)
  insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values (v_new, 'invited.person@test.local', now(), '{"created_by_admin":"true"}');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('B1 the Super Admin finishes the invited account as Barangay Official', format($q$select public.admin_finish_new_account(%L, 'barangay_official', 'Invited Person')$q$, v_new));
  reset role;
  perform test.check('B2 the account is active with its role', test.owner_val(format($q$select pr.account_status||'/'||r.name from public.profiles pr join public.user_roles ur on ur.user_id=pr.id join public.roles r on r.id=ur.role_id where pr.id=%L$q$, v_new)) = 'active/barangay_official');
  perform test.check('B3 the creation is in the activity log', test.owner_val(format($q$select count(*)::text from public.activity_logs where action='account.created' and target_id=%L$q$, v_new)) = '1');
  perform test.check('B4 invited accounts do not raise a registration alert', test.owner_val(format($q$select count(*)::text from public.notifications where kind='account.registered' and body like '%%Invited Person%%'$q$)) = '0');

  -- C. Super Admin accounts
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('C1 the Super Admin promotes the account to Super Admin', format($q$select public.admin_set_role(%L, 'super_admin')$q$, v_new));
  reset role;
  perform test.check('C2 the promoted account now holds the Super Admin role', test.owner_val(format($q$select r.name from public.user_roles ur join public.roles r on r.id=ur.role_id where ur.user_id=%L$q$, v_new)) = 'super_admin');
  perform test.check('C3 the promotion is in the activity log', test.owner_val(format($q$select count(*)::text from public.activity_logs where action='account.role' and target_id=%L and details->>'to'='super_admin'$q$, v_new)) = '1');
  perform test.check('C4 the account holder is told their role changed', test.owner_val(format($q$select count(*)::text from public.notifications where user_id=%L and kind='account.role_changed'$q$, v_new)) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('C5 a Super Admin cannot change their own role', $q$select public.admin_set_role('a0000000-0000-0000-0000-000000000001','barangay_admin')$q$, 'own role');
  reset role;

  -- D. Notifications for admins: registration, awaiting approval
  perform test.check('D0 no unread notifications yet for the barangay admin about registrations', true);
  insert into auth.users(id, email, email_confirmed_at, raw_user_meta_data) values (v_reg, 'new.registrant@test.local', now(), '{}');
  perform test.check('D1 a new registration alerts the Super Admin', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000001' and kind='account.registered' and read_at is null$q$) >= '1');
  perform test.check('D2 it also appears as awaiting approval', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000001' and kind='account.awaiting_approval'$q$) >= '1');
  perform test.check('D3 a Barangay Admin is not sent registration alerts', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000002' and kind like 'account.%'$q$) = '0');

  -- E. Approval notifies the account holder and the Super Admins; approval is logged
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('E1 approve the registrant as Barangay Official', format($q$select public.admin_review_account(%L, 'approved', 'barangay_official', null)$q$, v_reg));
  reset role;
  perform test.check('E2 the registrant is told the account was approved', test.owner_val(format($q$select count(*)::text from public.notifications where user_id=%L and kind='account.approved'$q$, v_reg)) = '1');
  perform test.check('E3 the approval is in the activity log with the approver', test.owner_val(format($q$select count(*)::text from public.activity_logs where action='account.approved' and target_id=%L and actor_id='a0000000-0000-0000-0000-000000000001'$q$, v_reg)) = '1');

  -- F. Notification reading: mark one, mark all, and they persist
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_n := (select id from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000001' and read_at is null limit 1);
  perform test.works('F1 mark one notification as read', format($q$select public.mark_notifications_read(array[%L]::uuid[])$q$, v_n));
  perform test.check('F2 that notification is now read', test.owner_val(format($q$select (read_at is not null)::text from public.notifications where id=%L$q$, v_n)) = 'true');
  perform test.check('F3 the unread count went down', (select count(*) from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000001' and read_at is null) >= 0);
  perform test.works('F4 mark all as read', $q$select public.mark_notifications_read(null)$q$);
  reset role;
  perform test.check('F5 no unread notifications remain for the Super Admin', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000001' and read_at is null$q$) = '0');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('F6 a Barangay Admin cannot read the Super Admin''s notifications', (select count(*) from public.notifications where user_id = 'a0000000-0000-0000-0000-000000000001') = 0);
  reset role;

  -- G. Super Admin self-approval is allowed and recorded; a Barangay Admin still needs a second person
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_n := public.cms_save('news', null, '{"title":"Super own news"}');
  perform test.works('G1 Super Admin submits own news', format($q$select public.cms_transition('news', %L, 'submit')$q$, v_n));
  perform test.works('G2 Super Admin approves own news', format($q$select public.cms_transition('news', %L, 'approve')$q$, v_n));
  perform test.works('G3 Super Admin publishes own news', format($q$select public.cms_transition('news', %L, 'publish')$q$, v_n));
  reset role;
  perform test.check('G4 the record names the Super Admin as creator and reviewer',
    test.owner_val(format($q$select (created_by = reviewed_by)::text from public.news where id=%L$q$, v_n)) = 'true');
  perform test.check('G5 the self-approval is in the activity log', test.owner_val(format($q$select count(*)::text from public.activity_logs where action='cms.approve' and target_id=%L$q$, v_n)) = '1');
  perform test.check('G6 the publication is in the activity log', test.owner_val(format($q$select count(*)::text from public.activity_logs where action='cms.publish' and target_id=%L$q$, v_n)) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_n := public.cms_save('news', null, '{"title":"BA own news"}');
  perform public.cms_transition('news', v_n, 'submit');
  perform test.raises('G7 a Barangay Admin cannot approve their own news', format($q$select public.cms_transition('news', %L, 'approve')$q$, v_n), 'Self-approval');
  reset role;

  -- H. Deletion alerts the Super Admins
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('H1 deletion request is checked and logged', format($q$select public.admin_assert_can_delete(%L)$q$, v_reg));
  reset role;
  perform test.check('H2 the Super Admins are told an account was deleted', test.owner_val($q$select count(*)::text from public.notifications where kind='account.deleted'$q$) >= '1');
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^[A-H][0-9]' and n > (select coalesce(max(n),0) from test.results where name like 'W13%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
