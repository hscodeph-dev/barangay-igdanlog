-- Phase 16.2.10 database tests. Run after 10 to 90.
\set ON_ERROR_STOP off
do $$ declare v_sess integer; v_before integer; begin
  -- fixtures: two new accounts (the profile trigger creates them as pending)
  insert into auth.users(id,email,email_confirmed_at) values
    ('a0000000-0000-0000-0000-0000000000a1','pending.person@test.local',now()),
    ('a0000000-0000-0000-0000-0000000000a2','editor.person@test.local',now());

  -- A. Who may use the functions
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.check('A1 the Super Admin (with MFA) lists users', (select count(*) from public.admin_user_list(null,null,null,0,50)) >= 9);
  perform test.check('A2 filter by status shows only the pending account',
    (select count(*) from public.admin_user_list('pending',null,null,0,50) where email = 'pending.person@test.local') = 1);
  perform test.check('A3 search by email finds the account',
    (select count(*) from public.admin_user_list(null,null,'editor.person@',0,50)) = 1);
  perform test.check('A4 a wildcard in the search does not match everything',
    (select count(*) from public.admin_user_list(null,null,'%',0,50)) = 0);
  perform test.check('A5 the list is limited to 100 rows', (select count(*) from public.admin_user_list(null,null,null,0,500)) <= 100);
  perform test.raises('A6 an invalid status filter is refused', $q$select * from public.admin_user_list('deleted',null,null,0,10)$q$, 'Invalid status');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('A7 a Super Admin without MFA (aal1) is refused', $q$select * from public.admin_user_list(null,null,null,0,10)$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A8 a Barangay Admin cannot list users', $q$select * from public.admin_user_list(null,null,null,0,10)$q$, 'Not authorized');
  perform test.raises('A9 a Barangay Admin cannot approve anyone',
    $q$select public.admin_review_account('a0000000-0000-0000-0000-0000000000a1','approved','barangay_official',null)$q$, 'Not authorized');
  reset role;
  perform test.as_anon();
  perform test.raises('A10 a visitor cannot use the user functions', $q$select * from public.admin_user_list(null,null,null,0,10)$q$, 'permission denied');
  reset role;

  -- B. Approvals and roles
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('B1 an invalid role cannot be approved',
    $q$select public.admin_review_account('a0000000-0000-0000-0000-0000000000a1','approved','super_admin',null)$q$, 'invalid role');
  perform test.works('B2 approve the pending account as Content Editor',
    $q$select public.admin_review_account('a0000000-0000-0000-0000-0000000000a1','approved','content_editor',null)$q$);
  perform test.works('B3 approve the second account as Content Editor',
    $q$select public.admin_review_account('a0000000-0000-0000-0000-0000000000a2','approved','content_editor',null)$q$);
  reset role;
  perform test.check('B4 the approved account is active with its role',
    test.owner_val($q$select pr.account_status||'/'||r.name from public.profiles pr join public.user_roles ur on ur.user_id=pr.id join public.roles r on r.id=ur.role_id where pr.id='a0000000-0000-0000-0000-0000000000a1'$q$) = 'active/content_editor');

  -- C. Module access for Content Editors
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('C1 give the editor two modules', $q$select public.admin_set_modules('a0000000-0000-0000-0000-0000000000a1', array['Announcements','Events'])$q$);
  perform test.raises('C2 an unknown module is refused', $q$select public.admin_set_modules('a0000000-0000-0000-0000-0000000000a1', array['Chess'])$q$, 'Unknown module');
  perform test.raises('C3 modules can only be set for Content Editors', $q$select public.admin_set_modules('a0000000-0000-0000-0000-000000000002', array['Events'])$q$, 'Content Editor accounts only');
  reset role;
  perform test.check('C4 two module rows are stored', test.owner_val($q$select count(*)::text from public.dashboard_module_assignments where user_id='a0000000-0000-0000-0000-0000000000a1'$q$) = '2');

  -- D. Changing a role removes module access that no longer applies
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('D1 you cannot change your own role', $q$select public.admin_set_role('a0000000-0000-0000-0000-000000000001','barangay_admin')$q$, 'own role');
  perform test.raises('D2 an unknown role name is refused', $q$select public.admin_set_role('a0000000-0000-0000-0000-0000000000a1','owner')$q$, 'Invalid role');
  perform test.works('D3 change the account to Barangay Official', $q$select public.admin_set_role('a0000000-0000-0000-0000-0000000000a1','barangay_official')$q$);
  reset role;
  perform test.check('D4 its module access was removed', test.owner_val($q$select count(*)::text from public.dashboard_module_assignments where user_id='a0000000-0000-0000-0000-0000000000a1'$q$) = '0');
  perform test.check('D5 the role change is in the audit log', test.owner_val($q$select count(*)::text from public.activity_logs where action='account.role' and target_id='a0000000-0000-0000-0000-0000000000a1' and details->>'to'='barangay_official'$q$) = '1');

  -- E. Suspension ends sessions and blocks work; reactivation restores it
  insert into auth.sessions(user_id) values ('a0000000-0000-0000-0000-000000000009');
  insert into auth.refresh_tokens(user_id) values ('a0000000-0000-0000-0000-000000000009');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('E1 suspend the Barangay Admin account (ba2)', $q$select public.admin_review_account('a0000000-0000-0000-0000-000000000009','suspended',null,'Account review')$q$);
  reset role;
  perform test.check('E2 the suspended account has no sessions left', test.owner_val($q$select count(*)::text from auth.sessions where user_id='a0000000-0000-0000-0000-000000000009'$q$) = '0');
  perform test.check('E3 and no refresh tokens', test.owner_val($q$select count(*)::text from auth.refresh_tokens where user_id='a0000000-0000-0000-0000-000000000009'$q$) = '0');
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.raises('E4 the suspended account cannot manage content', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('E5 you cannot suspend your own account', $q$select public.admin_review_account('a0000000-0000-0000-0000-000000000001','suspended',null,'x')$q$, 'cannot be suspended');
  perform test.works('E6 reactivate the account as Barangay Admin', $q$select public.admin_review_account('a0000000-0000-0000-0000-000000000009','reactivated','barangay_admin',null)$q$);
  perform test.works('E7 end another account''s sessions', $q$select public.admin_revoke_sessions('a0000000-0000-0000-0000-000000000003')$q$);
  perform test.raises('E8 you cannot end your own sessions here', $q$select public.admin_revoke_sessions('a0000000-0000-0000-0000-000000000001')$q$, 'own sessions');
  reset role;
  perform test.check('E9 the reactivated account is active again', test.owner_val($q$select account_status from public.profiles where id='a0000000-0000-0000-0000-000000000009'$q$) = 'active');

  -- F. The last active Super Admin is protected
  insert into auth.users(id,email,email_confirmed_at) values ('a0000000-0000-0000-0000-0000000000c1','second.super@test.local',now());
  update public.profiles set account_status='active', full_name='Second Super' where id='a0000000-0000-0000-0000-0000000000c1';
  insert into public.user_roles(user_id, role_id) select 'a0000000-0000-0000-0000-0000000000c1', id from public.roles where name='super_admin';
  reset role;
  perform test.check('F1 with a second active Super Admin, the other one is not the last', test.owner_val($q$select public.admin_active_super_count('a0000000-0000-0000-0000-000000000001')::text$q$) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('F2 the Super Admin suspends the second Super Admin (the first remains)', $q$select public.admin_review_account('a0000000-0000-0000-0000-0000000000c1','suspended',null,'Review')$q$);
  reset role;
  perform test.check('F3 now no other active Super Admin remains', test.owner_val($q$select public.admin_active_super_count('a0000000-0000-0000-0000-000000000001')::text$q$) = '0');
  perform test.check('F4 the suspended super admin has no sessions', (select count(*) from auth.sessions where user_id='a0000000-0000-0000-0000-0000000000c1') = 0);

  -- G. Profile names and deletion checks
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('G1 a one-letter name is refused', $q$select public.admin_update_profile('a0000000-0000-0000-0000-0000000000a1', 'A')$q$, '2 to 120');
  perform test.works('G2 the name is corrected', $q$select public.admin_update_profile('a0000000-0000-0000-0000-0000000000a1', 'Juan Dela Cruz')$q$);
  perform test.raises('G3 you cannot delete your own account', $q$select public.admin_assert_can_delete('a0000000-0000-0000-0000-000000000001')$q$, 'own account');
  perform test.works('G4 another pending account may be deleted (checks pass)', $q$select public.admin_assert_can_delete('a0000000-0000-0000-0000-0000000000a2')$q$);
  reset role;
  perform test.check('G4b one account can be read for the detail screen', (select email from public.admin_user_detail('a0000000-0000-0000-0000-0000000000a1')) = 'pending.person@test.local');
  perform test.check('G5 the name change is logged', test.owner_val($q$select count(*)::text from public.activity_logs where action='account.profile'$q$) >= '1');
  perform test.check('G6 deletion requests are logged', test.owner_val($q$select count(*)::text from public.activity_logs where action='account.delete'$q$) >= '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('G7 a Barangay Admin cannot request a deletion check', $q$select public.admin_assert_can_delete('a0000000-0000-0000-0000-0000000000a2')$q$, 'Not authorized');
  reset role;
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'S5%' and false) and name ~ '^([A-G])[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
