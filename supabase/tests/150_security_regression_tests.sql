-- Phase 16.2.14 security regression: things that must NOT be possible. Run after 10 to 140.
\set ON_ERROR_STOP off
do $$ declare v_rows integer; v_bad integer; v_total integer; begin
  -- X1. Visitors cannot run any save or admin function
  perform test.as_anon();
  select count(*) into v_bad from (values
    ('public.save_navigation_items(jsonb)'), ('public.save_appearance(text,text,text)'),
    ('public.save_site_details(text,text,text,jsonb)'), ('public.save_website_identity(text,text)'),
    ('public.admin_user_list(text,text,text,integer,integer)'), ('public.admin_set_role(uuid,text)'),
    ('public.admin_finish_new_account(uuid,text,text)'), ('public.admin_review_account(uuid,text,text,text)'),
    ('public.admin_assert_can_delete(uuid)'), ('public.cms_save(text,uuid,jsonb)'),
    ('public.cms_transition(text,uuid,text,text)'), ('public.set_inquiry_status(uuid,text)'),
    ('public.mark_notifications_read(uuid[])'), ('public.set_official_committees(uuid,uuid[])'),
    ('public.tournament_record_result(uuid,integer,integer,text)'), ('public.save_project_update(uuid,uuid,text,text,integer)')
  ) f(sig) where to_regprocedure(sig) is not null and has_function_privilege('anon', sig, 'EXECUTE');
  perform test.check('X1 visitors cannot execute any save or admin function', v_bad = 0);
  select count(*) into v_total from (values
    ('public.save_navigation_items(jsonb)'), ('public.save_appearance(text,text,text)'),
    ('public.save_site_details(text,text,text,jsonb)'), ('public.save_website_identity(text,text)'),
    ('public.admin_user_list(text,text,text,integer,integer)'), ('public.admin_set_role(uuid,text)'),
    ('public.admin_finish_new_account(uuid,text,text)'), ('public.admin_review_account(uuid,text,text,text)'),
    ('public.admin_assert_can_delete(uuid)'), ('public.cms_save(text,uuid,jsonb)'),
    ('public.cms_transition(text,uuid,text,text)'), ('public.set_inquiry_status(uuid,text)'),
    ('public.mark_notifications_read(uuid[])'), ('public.set_official_committees(uuid,uuid[])'),
    ('public.tournament_record_result(uuid,integer,integer,text)'), ('public.save_project_update(uuid,uuid,text,text,integer)')
  ) f(sig) where to_regprocedure(sig) is not null;
  perform test.check('X1b every listed function exists (so the check above is complete)', v_total = 16);
  reset role;

  -- X2. Visitors cannot read private tables
  perform test.as_anon();
  perform test.raises('X2a visitors cannot read inquiries', $q$select count(*) from public.contact_inquiries$q$, 'permission denied');
  perform test.raises('X2b visitors cannot read the activity log', $q$select count(*) from public.activity_logs$q$, 'permission denied');
  perform test.raises('X2c visitors cannot read notifications', $q$select count(*) from public.notifications$q$, 'permission denied');
  perform test.raises('X2d visitors cannot read profiles', $q$select count(*) from public.profiles$q$, 'permission denied');
  perform test.raises('X2e visitors cannot read role assignments', $q$select count(*) from public.user_roles$q$, 'permission denied');
  perform test.raises('X2f visitors cannot read login accounts', $q$select count(*) from auth.users$q$, 'permission denied');
  reset role;

  -- X3. A Barangay Official cannot change content or settings with direct table writes
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  begin update public.announcements set publication_status = 'published' where publication_status = 'draft';
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X3a direct publish of announcements is blocked (rows changed: 0)', v_rows = 0);
  begin update public.website_settings set website_name = 'Hacked';
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X3b direct change of the website name is blocked', v_rows = 0);
  begin update public.website_appearance set primary_color = '#000000';
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X3c direct change of colours is blocked', v_rows = 0);
  begin update public.profiles set full_name = 'Someone Else' where id <> '00000000-0000-0000-0000-000000000003';
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X3d a person cannot rename other accounts directly', v_rows = 0);
  reset role;

  -- X4. Nobody can grant themselves a role or read the audit trail by direct write
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('X4a a Barangay Admin cannot assign a role directly',
    $q$insert into public.user_roles(user_id, role_id) select '00000000-0000-0000-0000-000000000003', id from public.roles where name = 'super_admin'$q$, 'permission denied');
  begin delete from public.activity_logs;
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X4b the activity log cannot be deleted by a Barangay Admin', v_rows = 0);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('X4c a Barangay Official cannot read the activity log', (select count(*) from public.activity_logs) = 0);
  perform test.raises('X4d a Barangay Official cannot insert notifications for others',
    $q$insert into public.notifications(user_id, kind, title, body) values ('a0000000-0000-0000-0000-000000000002', 'x', 'fake', 'fake')$q$, 'permission denied');
  reset role;

  -- X5. Super Admin: the activity log is append-only, even for the Super Admin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  select count(*) into v_total from public.activity_logs;
  begin delete from public.activity_logs;
  get diagnostics v_rows = row_count;
  exception when others then v_rows := 0;
  end;
  perform test.check('X5a the Super Admin cannot erase the activity log', v_rows = 0);
  reset role;
  perform test.check('X5b the activity log still has its entries', (select count(*) from public.activity_logs) >= v_total);

  -- X6. Suspended and pending accounts cannot act (a fresh pending account, never approved)
  insert into auth.users(id, email, email_confirmed_at) values ('a0000000-0000-0000-0000-0000000000f1', 'still.pending@test.local', now());
  perform test.as_user('a0000000-0000-0000-0000-0000000000f1');
  perform test.raises('X6a a pending or unrolled account cannot write content',
    $q$select public.cms_save('announcements', null, '{"title":"sneaky"}')$q$, 'Not authorized');
  reset role;

  -- X7. Public pages expose only published content
  perform test.as_anon();
  perform test.check('X7a visitors never see draft announcements', (select count(*) from public.announcements where publication_status <> 'published') = 0);
  perform test.check('X7b visitors never see draft tournaments', (select count(*) from public.tournaments where publication_status <> 'published') = 0);
  reset role;
  perform test.as_anon();
  perform test.raises('X7c visitors cannot read tournament players at all', $q$select count(*) from public.tournament_players$q$, 'permission denied');
  reset role;
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^X[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
