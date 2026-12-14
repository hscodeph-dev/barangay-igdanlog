-- Phase 16.2.2 database tests. Run against a LOCAL test database only (see README).
\set ON_ERROR_STOP off
\pset pager off
drop schema if exists test cascade;
create schema test;
create table test.results(n serial primary key, name text, ok boolean, detail text);
grant usage on schema test to public;
grant all on test.results to public;
grant usage, select on sequence test.results_n_seq to public;

create function test.check(p_name text, p_ok boolean, p_detail text default '') returns void
language sql as $$ insert into test.results(name, ok, detail) values (p_name, coalesce(p_ok, false), p_detail) $$;

-- run a statement and expect it to fail with a message matching the pattern
create function test.raises(p_name text, p_sql text, p_pattern text) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into test.results(name, ok, detail) values (p_name, false, 'no error was raised');
exception when others then
  insert into test.results(name, ok, detail) values (p_name, sqlerrm ilike '%' || p_pattern || '%', sqlerrm);
end $$;

-- run a statement and expect it to succeed
create function test.works(p_name text, p_sql text) returns void language plpgsql as $$
begin
  execute p_sql;
  insert into test.results(name, ok, detail) values (p_name, true, '');
exception when others then
  insert into test.results(name, ok, detail) values (p_name, false, sqlerrm);
end $$;

-- read a single value ignoring row level security
create function test.owner_val(p_sql text) returns text language plpgsql security definer as $$
declare r text; begin execute p_sql into r; return r; end $$;

create function test.as_user(p_user uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, false);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_user, 'aal', p_aal)::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
create function test.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  perform set_config('request.jwt.claims', '', false);
  perform set_config('role', 'anon', false);
end $$;

-- ---------------------------------------------------------------- fixtures
insert into auth.users(id, email, email_confirmed_at) values
 ('a0000000-0000-0000-0000-000000000001','sa@test.local',now()),
 ('a0000000-0000-0000-0000-000000000002','ba@test.local',now()),
 ('a0000000-0000-0000-0000-000000000003','bo@test.local',now()),
 ('a0000000-0000-0000-0000-000000000004','ska@test.local',now()),
 ('a0000000-0000-0000-0000-000000000005','sko@test.local',now()),
 ('a0000000-0000-0000-0000-000000000006','ce@test.local',now()),
 ('a0000000-0000-0000-0000-000000000007','pend@test.local',now()),
 ('a0000000-0000-0000-0000-000000000008','susp@test.local',now()),
 ('a0000000-0000-0000-0000-000000000009','ba2@test.local',now());
update public.profiles set account_status='active'
 where id in ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003',
              'a0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000005','a0000000-0000-0000-0000-000000000006',
              'a0000000-0000-0000-0000-000000000009');
update public.profiles set account_status='suspended' where id='a0000000-0000-0000-0000-000000000008';
insert into public.user_roles(user_id, role_id)
 select v.u::uuid, r.id from (values
  ('a0000000-0000-0000-0000-000000000001','super_admin'),
  ('a0000000-0000-0000-0000-000000000002','barangay_admin'),
  ('a0000000-0000-0000-0000-000000000003','barangay_official'),
  ('a0000000-0000-0000-0000-000000000004','sk_admin'),
  ('a0000000-0000-0000-0000-000000000005','sk_official'),
  ('a0000000-0000-0000-0000-000000000006','content_editor'),
  ('a0000000-0000-0000-0000-000000000008','barangay_admin'),
  ('a0000000-0000-0000-0000-000000000009','barangay_admin')) v(u, name)
 join public.roles r on r.name = v.name;
insert into public.dashboard_module_assignments(user_id, module_key) values
 ('a0000000-0000-0000-0000-000000000006','Announcements'),('a0000000-0000-0000-0000-000000000006','Events');
insert into public.announcement_categories(id,name,slug) values ('c0000000-0000-0000-0000-000000000001','General','general');

-- =========================================================================
-- A. Baseline: no direct writes, anonymous sees published rows only
-- =========================================================================
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A1 authenticated cannot insert into announcements directly',
    $q$insert into public.announcements(slug,title) values ('x','x')$q$, 'permission denied');
  perform test.raises('A2 authenticated cannot update announcements directly',
    $q$update public.announcements set title='x'$q$, 'permission denied');
  perform test.raises('A3 authenticated cannot delete announcements directly',
    $q$delete from public.announcements$q$, 'permission denied');
  perform test.raises('A4 authenticated cannot write cms_versions directly',
    $q$insert into public.cms_versions(table_name,record_id,version_no,change_type,snapshot) values ('x',gen_random_uuid(),1,'x','{}')$q$, 'permission denied');
  perform test.raises('A5 authenticated cannot write content_approvals directly',
    $q$insert into public.content_approvals(table_name,record_id,action) values ('x',gen_random_uuid(),'submit')$q$, 'permission denied');
  perform test.raises('A6 authenticated cannot write notifications directly',
    $q$insert into public.notifications(user_id,kind,title) values ('a0000000-0000-0000-0000-000000000002','x','x')$q$, 'permission denied');
  perform test.raises('A7 authenticated cannot write profiles directly',
    $q$update public.profiles set account_status='active'$q$, 'permission denied');
end $$;
reset role;
do $$ begin
  perform test.as_anon();
  perform test.raises('A8 anonymous cannot call cms_save', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'permission denied');
  perform test.raises('A9 anonymous cannot call cms_transition', $q$select public.cms_transition('announcements', gen_random_uuid(), 'publish')$q$, 'permission denied');
  perform test.raises('A10 anonymous cannot read content_approvals', $q$select count(*) from public.content_approvals$q$, 'permission denied');
  perform test.raises('A11 anonymous cannot read contact inquiries', $q$select count(*) from public.contact_inquiries$q$, 'permission denied');
end $$;
reset role;

-- =========================================================================
-- B. cms_save: authorization, validation and the bug fixes
-- =========================================================================
do $$ declare v uuid; begin
  -- B1 Super Admin with MFA can create
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v := public.cms_save('announcements', null, '{"title":"SA draft","excerpt":"","body":null}'::jsonb);
  perform test.check('B1 Super Admin (aal2) creates a draft with blank excerpt and null body (D2 fix)', v is not null);
  perform set_config('test.sa_ann', v::text, false);
  reset role;
  perform test.check('B1b created_by is the creator', test.owner_val(format('select created_by::text from public.announcements where id=%L', v)) = 'a0000000-0000-0000-0000-000000000001');
  perform test.check('B1c status starts as draft', test.owner_val(format('select publication_status from public.announcements where id=%L', v)) = 'draft');
  perform test.check('B1d slug is generated', test.owner_val(format('select slug from public.announcements where id=%L', v)) ~ '^sa-draft-[0-9a-f]{6}$');
  perform test.check('B1e blank excerpt uses the default empty string', test.owner_val(format('select excerpt from public.announcements where id=%L', v)) = '');
  perform test.check('B1f a version snapshot exists', test.owner_val(format('select count(*)::text from public.cms_versions where record_id=%L', v)) = '1');
  perform test.check('B1g activity log row with details was written (D1 fix)', test.owner_val(format($q$select count(*)::text from public.activity_logs where target_id=%L and details->>'table'='announcements'$q$, v)) = '1');
end $$;
reset role;
do $$ begin
  -- B2 Super Admin WITHOUT MFA is refused
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('B2 Super Admin without MFA (aal1) is refused', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
end $$;
reset role;
do $$ begin
  -- B3 pending and suspended accounts are refused
  perform test.as_user('a0000000-0000-0000-0000-000000000007');
  perform test.raises('B3 pending account is refused', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000008');
  perform test.raises('B3b suspended Barangay Admin is refused', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
end $$;
reset role;
do $$ begin
  -- B4 Barangay Official: allowed modules only
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('B4 Barangay Official can draft an announcement', $q$select public.cms_save('announcements', null, '{"title":"BO draft"}')$q$);
  perform test.works('B4b Barangay Official can draft a gallery photo', $q$select public.cms_save('gallery_photos', null, '{"title":"p","image_path":"/media/public-images/2026/12/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png"}')$q$);
  perform test.raises('B4c Barangay Official cannot draft services', $q$select public.cms_save('services', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.raises('B4d Barangay Official cannot draft officials', $q$select public.cms_save('officials', null, '{"full_name":"Test Person","position":"Captain","group_name":"barangay"}')$q$, 'Not authorized');
  perform test.raises('B4e Barangay Official cannot touch SK content', $q$select public.cms_save('sk_content', null, '{"kind":"announcement","title":"x"}')$q$, 'Not authorized');
  perform test.raises('B4f Barangay Official cannot write FAQs (website scope)', $q$select public.cms_save('faqs', null, '{"question":"q","answer":"a"}')$q$, 'Not authorized');
end $$;
reset role;
do $$ begin
  -- B5 Content Editor: assigned modules only
  perform test.as_user('a0000000-0000-0000-0000-000000000006');
  perform test.works('B5 Content Editor can draft in an assigned module (Announcements)', $q$select public.cms_save('announcements', null, '{"title":"CE draft"}')$q$);
  perform test.works('B5b Content Editor can draft in an assigned module (Events)', $q$select public.cms_save('events', null, '{"title":"CE event","starts_at":"2026-12-20T09:00:00+08:00"}')$q$);
  perform test.raises('B5c Content Editor cannot draft News (not assigned)', $q$select public.cms_save('news', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.raises('B5d Content Editor cannot draft Projects (no module)', $q$select public.cms_save('projects', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.raises('B5e Content Editor cannot approve', $q$select public.cms_transition('announcements', gen_random_uuid(), 'approve')$q$, 'Record not found');
end $$;
reset role;
do $$ begin
  -- B6 SK separation
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  perform test.works('B6 SK Official can draft SK content', $q$select public.cms_save('sk_content', null, '{"kind":"announcement","title":"SKO draft"}')$q$);
  perform test.raises('B6b SK Official cannot draft barangay announcements', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.works('B6c SK Admin can draft SK content', $q$select public.cms_save('sk_content', null, '{"kind":"event","title":"SKA event"}')$q$);
  perform test.raises('B6d SK Admin cannot draft barangay announcements', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');
  perform test.raises('B6e SK Admin cannot write FAQs', $q$select public.cms_save('faqs', null, '{"question":"q","answer":"a"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B6f Barangay Admin cannot draft SK content', $q$select public.cms_save('sk_content', null, '{"kind":"announcement","title":"x"}')$q$, 'Not authorized');
end $$;
reset role;
do $$ begin
  -- B7 allow-list and field protection
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B7 unknown table is refused', $q$select public.cms_save('profiles', null, '{"full_name":"x"}')$q$, 'Unknown content module');
  perform test.raises('B7b table name injection is refused', $q$select public.cms_save('announcements; drop table public.news', null, '{"title":"x"}')$q$, 'Unknown content module');
  perform test.raises('B7c caller cannot set created_by', $q$select public.cms_save('announcements', null, '{"title":"x","created_by":"a0000000-0000-0000-0000-000000000001"}')$q$, 'cannot be set');
  perform test.raises('B7d caller cannot set publication_status', $q$select public.cms_save('announcements', null, '{"title":"x","publication_status":"published"}')$q$, 'cannot be set');
  perform test.raises('B7e caller cannot set reviewed_by', $q$select public.cms_save('announcements', null, '{"title":"x","reviewed_by":"a0000000-0000-0000-0000-000000000002"}')$q$, 'cannot be set');
  perform test.raises('B7f caller cannot choose the slug', $q$select public.cms_save('announcements', null, '{"title":"x","slug":"hijack"}')$q$, 'cannot be set');
  perform test.raises('B7g unknown field is refused', $q$select public.cms_save('announcements', null, '{"title":"x","nonsense":1}')$q$, 'cannot be set');
  perform test.raises('B7h non-object data is refused', $q$select public.cms_save('announcements', null, '"text"')$q$, 'Invalid data');
  perform test.raises('B7i oversized field is refused', format($q$select public.cms_save('announcements', null, jsonb_build_object('title','x','body',%L))$q$, repeat('a', 100001)), 'too long');
  -- file paths
  perform test.raises('B8 path traversal is refused', $q$select public.cms_save('announcements', null, '{"title":"x","image_path":"/images/../../etc/passwd"}')$q$, 'Invalid file path');
  perform test.raises('B8b external URL as image path is refused', $q$select public.cms_save('announcements', null, '{"title":"x","image_path":"https://evil.example/x.png"}')$q$, 'Invalid file path');
  perform test.raises('B8c javascript: path is refused', $q$select public.cms_save('announcements', null, '{"title":"x","image_path":"javascript:alert(1)"}')$q$, 'Invalid file path');
  perform test.works('B8d /images path is accepted', $q$select public.cms_save('announcements', null, '{"title":"img ok","image_path":"/images/news/a.png"}')$q$);
  perform test.works('B8e /media path is accepted', $q$select public.cms_save('announcements', null, '{"title":"media ok","image_path":"/media/public-images/2026/12/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.webp"}')$q$);
  -- validation from the database itself
  perform test.raises('B9 invalid event dates are refused', $q$select public.cms_save('events', null, '{"title":"bad","starts_at":"2026-12-20T10:00:00+08:00","ends_at":"2026-12-19T10:00:00+08:00"}')$q$, 'events_check');
  perform test.raises('B9b invalid timestamp is refused', $q$select public.cms_save('events', null, '{"title":"bad","starts_at":"not a date"}')$q$, 'invalid input');
  perform test.raises('B9c project progress above 100 is refused', $q$select public.cms_save('projects', null, '{"title":"bad","progress_percent":101}')$q$, 'progress_percent');
  perform test.works('B9d project with valid progress is accepted', $q$select public.cms_save('projects', null, '{"title":"Road","progress_percent":40,"status":"ongoing"}')$q$);
  -- video hosts
  perform test.works('B10 YouTube video is accepted', $q$select public.cms_save('gallery_videos', null, '{"title":"v","platform":"youtube","video_url":"https://www.youtube.com/watch?v=abc"}')$q$);
  perform test.works('B10b Facebook video is accepted', $q$select public.cms_save('gallery_videos', null, '{"title":"v2","platform":"facebook","video_url":"https://www.facebook.com/watch/?v=1"}')$q$);
  perform test.raises('B10c other video host is refused', $q$select public.cms_save('gallery_videos', null, '{"title":"v3","platform":"youtube","video_url":"https://evil.example/watch"}')$q$, 'gallery_videos_host_chk');
  perform test.raises('B10d non-https video is refused', $q$select public.cms_save('gallery_videos', null, '{"title":"v4","platform":"youtube","video_url":"http://www.youtube.com/watch?v=abc"}')$q$, 'check');
  perform test.raises('B10e arbitrary iframe HTML is refused', $q$select public.cms_save('gallery_videos', null, '{"title":"v5","platform":"youtube","video_url":"<iframe src=x></iframe>"}')$q$, 'check');
  perform test.raises('B10f bad gallery photo path is refused', $q$select public.cms_save('gallery_photos', null, '{"title":"p","image_path":"https://evil.example/a.png"}')$q$, 'Invalid file path');
end $$;
reset role;

-- =========================================================================
-- C. Ownership and visibility
-- =========================================================================
do $$ declare v_bo uuid; v_ba uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  v_bo := public.cms_save('news', null, '{"title":"BO news"}');
  perform set_config('test.bo_news', v_bo::text, false);
  perform test.works('C1 creator can edit own draft', format($q$select public.cms_save('news', %L, '{"title":"BO news edited","excerpt":"e"}')$q$, v_bo));
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_ba := public.cms_save('news', null, '{"title":"BA news"}');
  perform set_config('test.ba_news', v_ba::text, false);
  perform test.works('C2 approver can edit another user''s draft', format($q$select public.cms_save('news', %L, '{"excerpt":"fixed by admin"}')$q$, v_bo));
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('C3 drafter cannot edit someone else''s draft', format($q$select public.cms_save('news', %L, '{"excerpt":"hack"}')$q$, v_ba), 'only edit content you created');
  perform test.check('C4 drafter sees own draft but not others'' drafts', (select count(*) from public.news where title like '%news%' and publication_status='draft') = 1);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('C5 approver sees all drafts in scope', (select count(*) from public.news where publication_status='draft') = 2);
  perform test.as_anon();
  perform test.check('C6 anonymous sees no drafts', (select count(*) from public.news) = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.check('C7 SK Admin cannot see barangay drafts', (select count(*) from public.news) = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000006');
  perform test.check('C8 Content Editor without News assignment sees no news drafts', (select count(*) from public.news) = 0);
end $$;
reset role;

-- =========================================================================
-- D. Review workflow
-- =========================================================================
do $$ declare v uuid; v2 uuid; begin
  v := current_setting('test.bo_news')::uuid;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('D1 an official cannot publish a draft', format($q$select public.cms_transition('news', %L, 'publish')$q$, v), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('D1b even an approver cannot publish a plain draft', format($q$select public.cms_transition('news', %L, 'publish')$q$, v), 'Only approved content');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('D2 creator submits for review', format($q$select public.cms_transition('news', %L, 'submit')$q$, v));
  reset role;
  perform test.check('D2b status is pending_review', test.owner_val(format('select publication_status from public.news where id=%L', v)) = 'pending_review');
  perform test.check('D2c reviewers were notified', test.owner_val($q$select count(*)::text from public.notifications where kind='content.submitted' and user_id in ('a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000009')$q$) = '2');
  perform test.check('D2d the submitter was not notified', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000003'$q$) = '0');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('D3 submitter cannot approve', format($q$select public.cms_transition('news', %L, 'approve')$q$, v), 'Not authorized');
  perform test.raises('D3b submitter cannot publish', format($q$select public.cms_transition('news', %L, 'publish')$q$, v), 'Not authorized');
  perform test.raises('D3c submitter cannot edit while pending', format($q$select public.cms_save('news', %L, '{"excerpt":"x"}')$q$, v), 'Only draft or rejected');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('D4 rejection needs a reason', format($q$select public.cms_transition('news', %L, 'reject', 'no')$q$, v), 'reason is required');
  perform test.works('D4b reviewer rejects with a reason', format($q$select public.cms_transition('news', %L, 'reject', 'Please add the date of the event')$q$, v));
  reset role;
  perform test.check('D4c rejection reason stored', test.owner_val(format('select rejection_reason from public.news where id=%L', v)) = 'Please add the date of the event');
  perform test.check('D4d creator notified with the reason', test.owner_val($q$select body from public.notifications where kind='content.reject' and user_id='a0000000-0000-0000-0000-000000000003'$q$) = 'Please add the date of the event');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('D5 creator edits a rejected item (becomes draft)', format($q$select public.cms_save('news', %L, '{"excerpt":"date added"}')$q$, v));
  reset role;
  perform test.check('D5b status returned to draft', test.owner_val(format('select publication_status from public.news where id=%L', v)) = 'draft');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('D5c resubmit', format($q$select public.cms_transition('news', %L, 'submit')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('D6 reviewer approves', format($q$select public.cms_transition('news', %L, 'approve')$q$, v));
  reset role;
  perform test.check('D6b reviewer recorded', test.owner_val(format('select reviewed_by::text from public.news where id=%L', v)) = 'a0000000-0000-0000-0000-000000000002');
  perform test.check('D6c approval date recorded', test.owner_val(format('select (reviewed_at is not null)::text from public.news where id=%L', v)) = 'true');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('D7 reviewer publishes', format($q$select public.cms_transition('news', %L, 'publish')$q$, v));
  reset role;
  perform test.check('D7b publish_at was set so the public can see it (D3 fix)', test.owner_val(format('select (publish_at is not null and publish_at <= now())::text from public.news where id=%L', v)) = 'true');
  perform test.as_anon();
  perform test.check('D7c published item is visible to anonymous visitors', (select count(*) from public.news where id = v) = 1);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('D8 published item cannot be edited directly', format($q$select public.cms_save('news', %L, '{"excerpt":"x"}')$q$, v), 'Only draft or rejected');
  perform test.raises('D8b published item cannot be deleted', format($q$select public.cms_transition('news', %L, 'delete')$q$, v), 'Archive content');
  perform test.works('D9 reviewer returns published item to draft', format($q$select public.cms_transition('news', %L, 'revert')$q$, v));
  perform test.as_anon();
  perform test.check('D9b reverted item disappears from the public site', (select count(*) from public.news where id = v) = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('D10 archive', format($q$select public.cms_transition('news', %L, 'archive')$q$, v));
  perform test.as_anon();
  perform test.check('D10b archived item is not public', (select count(*) from public.news where id = v) = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('D11 archived item can be deleted by an approver', format($q$select public.cms_transition('news', %L, 'delete')$q$, v));
  perform test.check('D11b history records survive deletion', test.owner_val(format('select count(*)::text from public.cms_versions where record_id=%L', v)) ::int > 3);
end $$;
reset role;

-- =========================================================================
-- E. Two-person rule
-- =========================================================================
do $$ declare v uuid; v2 uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v := public.cms_save('announcements', null, '{"title":"SA own item"}');
  perform test.works('E1 Super Admin submits own item', format($q$select public.cms_transition('announcements', %L, 'submit')$q$, v));
  perform test.works('E2 Super Admin approves own item (self-approval allowed for Super Admin)', format($q$select public.cms_transition('announcements', %L, 'approve')$q$, v));
  perform test.works('E2b Super Admin publishes own item', format($q$select public.cms_transition('announcements', %L, 'publish')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v2 := public.cms_save('announcements', null, '{"title":"BA own item"}');
  perform public.cms_transition('announcements', v2, 'submit');
  perform test.raises('E2c a Barangay Admin cannot approve their own item', format($q$select public.cms_transition('announcements', %L, 'approve')$q$, v2), 'Self-approval');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.as_anon();
  perform test.check('E3c it is visible publicly', (select count(*) from public.announcements where id = v) = 1);
  reset role;
  -- database-level backstop for a table that had no such rule before (events)
  perform test.raises('E4 database rejects publishing an event whose reviewer is its creator',
    $q$update public.events set publication_status='published', reviewed_by=created_by, reviewed_at=now() where created_by is not null$q$, 'two_person');
end $$;
reset role;

-- =========================================================================
-- F. Events (table that had no ownership columns before 16.2.2)
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000006');
  v := public.cms_save('events', null, '{"title":"Fun Run","starts_at":"2026-12-25T06:00:00+08:00","location":"Barangay Hall"}');
  perform test.works('F1 editor submits own event', format($q$select public.cms_transition('events', %L, 'submit')$q$, v));
  perform test.raises('F2 editor cannot publish own event', format($q$select public.cms_transition('events', %L, 'publish')$q$, v), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('F3 Barangay Admin publishes the event', format($q$select public.cms_transition('events', %L, 'publish')$q$, v));
  perform test.as_anon();
  perform test.check('F4 event is public', (select count(*) from public.events where id = v) = 1);
  perform test.check('F4b the editor''s other unpublished draft is not public', (select count(*) from public.events where title = 'CE event') = 0);
end $$;
reset role;

-- =========================================================================
-- G. Simple flow (website management) and singleton tables
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v := public.cms_save('faqs', null, '{"question":"What are the office hours?","answer":"Monday to Friday"}');
  perform test.works('G1 Super Admin publishes an FAQ', format($q$select public.cms_transition('faqs', %L, 'publish')$q$, v));
  perform test.as_anon();
  perform test.check('G1b FAQ is public', (select count(*) from public.faqs) = 1);
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('G2 FAQ can be archived', format($q$select public.cms_transition('faqs', %L, 'archive')$q$, v));
  perform test.as_anon();
  perform test.check('G2b archived FAQ is hidden', (select count(*) from public.faqs) = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('G3 Barangay Admin cannot publish website content', format($q$select public.cms_transition('faqs', %L, 'publish')$q$, v), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('G4 contact information (single record) can be saved', $q$select public.cms_save('contact_information', null, '{"phone":"123","email":"hall@example.test","address":"Igdanlog"}')$q$);
  perform test.works('G4b and saved again without creating a second row', $q$select public.cms_save('contact_information', null, '{"phone":"456"}')$q$);
  perform test.check('G4c still exactly one contact record', test.owner_val('select count(*)::text from public.contact_information') = '1');
  perform test.check('G4d the update was applied', test.owner_val('select phone from public.contact_information') = '456');
  perform test.works('G4e contact information is published', $q$select public.cms_transition('contact_information', null, 'publish')$q$);
  perform test.raises('G5 emergency contact needs a name and phone', $q$select public.cms_save('emergency_contacts', null, '{"description":"x"}')$q$, 'null value');
  perform test.works('G5b emergency contact saved', $q$select public.cms_save('emergency_contacts', null, '{"name":"Fire","phone":"160"}')$q$);
  perform test.raises('G6 homepage section with an invalid key is refused', $q$select public.cms_save('homepage_sections', null, '{"section_key":"evil"}')$q$, 'section_key');
  perform test.works('G6b homepage hero is saved', $q$select public.cms_save('homepage_sections', null, '{"section_key":"hero","title":"Welcome","body":"Hello"}')$q$);
end $$;
reset role;

-- =========================================================================
-- H. Catalog (categories) and SK workflow
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('H1 official cannot create categories', $q$select public.cms_save('announcement_categories', null, '{"name":"Health","slug":"health"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v := public.cms_save('announcement_categories', null, '{"name":"Health"}');
  perform test.check('H1b Barangay Admin creates a category', v is not null);
  perform test.works('H1c category can be deleted', format($q$select public.cms_transition('announcement_categories', %L, 'delete')$q$, v));
  -- SK workflow with separate approvers
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  v := public.cms_save('sk_content', null, '{"kind":"project","title":"Youth Clean-up"}');
  perform test.works('H2 SK Official submits', format($q$select public.cms_transition('sk_content', %L, 'submit')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('H3 Barangay Admin cannot approve SK content', format($q$select public.cms_transition('sk_content', %L, 'approve')$q$, v), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.works('H4 SK Admin publishes', format($q$select public.cms_transition('sk_content', %L, 'publish')$q$, v));
  perform test.as_anon();
  perform test.check('H4b SK content is public', (select count(*) from public.sk_content) = 1);
  perform test.check('H4c SK notification reached the SK Admin', test.owner_val($q$select count(*)::text from public.notifications where user_id='a0000000-0000-0000-0000-000000000004' and kind='content.submitted'$q$) = '1');
end $$;
reset role;

-- =========================================================================
-- I. Officials: SK officials are managed in the SK scope
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v := public.cms_save('officials', null, '{"full_name":"Juan Dela Cruz","position":"SK Chairperson","group_name":"sk"}');
  perform test.check('I1 SK Admin creates an SK official', v is not null);
  perform test.raises('I2 SK Admin cannot create a barangay official', $q$select public.cms_save('officials', null, '{"full_name":"Maria Santos","position":"Captain","group_name":"barangay"}')$q$, 'Not authorized');
  perform test.raises('I3 group cannot be changed after creation', format($q$select public.cms_save('officials', %L, '{"group_name":"barangay"}')$q$, v), 'cannot be changed');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('I4 Barangay Admin creates a barangay official', $q$select public.cms_save('officials', null, '{"full_name":"Maria Santos","position":"Barangay Captain","group_name":"barangay"}')$q$);
  perform test.raises('I5 Barangay Admin cannot publish an SK official', format($q$select public.cms_transition('officials', %L, 'publish')$q$, v), 'Not authorized');
end $$;
reset role;

-- =========================================================================
-- J. Contact inquiries
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_anon();
  v := public.submit_contact_inquiry('Visitor Name','visitor@example.test','', 'Question', 'Hello, I have a question about services.');
  perform test.check('J1 anonymous visitor can still submit an inquiry', v is not null);
  perform set_config('test.inquiry', v::text, false);
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('J2 Barangay Official cannot read inquiries', (select count(*) from public.contact_inquiries) = 0);
  perform test.raises('J2b Barangay Official cannot change status', format($q$select public.set_inquiry_status(%L,'resolved')$q$, v), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('J3 Barangay Admin can read inquiries', (select count(*) from public.contact_inquiries) = 1);
  perform test.works('J3b mark in progress', format($q$select public.set_inquiry_status(%L,'in_progress')$q$, v));
  perform test.raises('J3c invalid status refused', format($q$select public.set_inquiry_status(%L,'deleted')$q$, v), 'Invalid status');
  perform test.raises('J3d only archived inquiries can be deleted', format($q$select public.delete_inquiry(%L)$q$, v), 'Only archived');
  perform test.works('J3e archive', format($q$select public.set_inquiry_status(%L,'archived')$q$, v));
  perform test.works('J3f delete archived', format($q$select public.delete_inquiry(%L)$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.check('J4 Super Admin sees the audit entries', (select count(*) from public.activity_logs where action like 'inquiry.%') = 3);
end $$;
reset role;

-- =========================================================================
-- K. Notifications and history visibility
-- =========================================================================
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('K1 user sees only their own notifications', (select count(*) from public.notifications where user_id <> 'a0000000-0000-0000-0000-000000000003') = 0);
  perform test.check('K1b user has notifications', (select count(*) from public.notifications) >= 1);
  perform test.works('K1c mark all read', $q$select public.mark_notifications_read()$q$);
  perform test.check('K1d all read', (select count(*) from public.notifications where read_at is null) = 0);
  perform test.check('K2 drafter sees history only for their own changes', (select count(*) from public.cms_versions where changed_by <> 'a0000000-0000-0000-0000-000000000003') = 0);
  perform test.as_anon();
  perform test.raises('K3 anonymous cannot read history', $q$select count(*) from public.cms_versions$q$, 'permission denied');
end $$;
reset role;

-- =========================================================================
-- L. Storage policies
-- =========================================================================
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('L1 staff may upload a generated image name', public.can_upload('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp'));
  perform test.check('L2 original filenames are refused', not public.can_upload('public-images','2026/12/my photo.webp'));
  perform test.check('L2b path tricks are refused', not public.can_upload('public-images','../2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp'));
  perform test.check('L2c executable extensions are refused', not public.can_upload('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.php'));
  perform test.check('L2d svg is refused', not public.can_upload('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.svg'));
  perform test.check('L2e pdf is refused in the image bucket', not public.can_upload('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.pdf'));
  perform test.check('L2f image is refused in the document bucket', not public.can_upload('public-documents','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.png'));
  perform test.check('L2g pdf accepted in the document bucket', public.can_upload('public-documents','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.pdf'));
  perform test.check('L2h unknown bucket refused', not public.can_upload('other','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.png'));
  perform test.works('L3 staff can insert a valid object row', $q$insert into storage.objects(bucket_id,name,owner_id) values ('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp','a0000000-0000-0000-0000-000000000002')$q$);
  perform test.raises('L3b staff cannot insert a badly named object', $q$insert into storage.objects(bucket_id,name,owner_id) values ('public-images','evil.php','a0000000-0000-0000-0000-000000000002')$q$, 'row-level security');
  perform test.as_user('a0000000-0000-0000-0000-000000000007');
  perform test.check('L4 pending account cannot upload', not public.can_upload('public-images','2026/12/0b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp'));
  perform test.as_anon();
  perform test.raises('L5 anonymous cannot upload', $q$insert into storage.objects(bucket_id,name) values ('public-images','2026/12/1b6f3b9e-1a2b-4c3d-8e9f-0a1b2c3d4e5f.webp')$q$, 'row-level security');
  perform test.check('L6 buckets are configured', (select count(*) from storage.buckets where id in ('public-images','public-documents','private-documents')) = 3);
  perform test.check('L6b image bucket allows only jpeg/png/webp', (select allowed_mime_types = array['image/jpeg','image/png','image/webp'] from storage.buckets where id='public-images'));
  perform test.check('L6c private bucket is not public', (select not public from storage.buckets where id='private-documents'));
end $$;
reset role;

-- =========================================================================
-- M. Existing data is preserved and old paths still work
-- =========================================================================
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('M1 legacy /images path still accepted for gallery', $q$select public.cms_save('gallery_photos', null, '{"title":"legacy","image_path":"/images/gallery/a.jpg"}')$q$);
  perform test.raises('M2 gallery photo path must still be an image', $q$select public.cms_save('gallery_photos', null, '{"title":"x","image_path":"/media/public-images/2026/12/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.exe"}')$q$, 'check');
  perform test.raises('M3 service form must be a PDF', $q$select public.cms_save('service_forms', null, '{"title":"form","file_path":"/media/public-documents/2026/12/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.png"}')$q$, 'check');
  perform test.works('M3b service form PDF accepted', $q$select public.cms_save('service_forms', null, '{"title":"form","file_path":"/media/public-documents/2026/12/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.pdf"}')$q$);
end $$;
reset role;

-- =========================================================================
-- N. Rows that existed before the migration
-- =========================================================================
do $$ declare v uuid; begin
  perform test.as_anon();
  perform test.check('N1 legacy published rows are still public', (select count(*) from public.events where slug='legacy-event') = 1 and (select count(*) from public.services where slug='legacy-service') = 1);
  perform test.check('N1b legacy draft is not public', (select count(*) from public.events where slug='legacy-draft-event') = 0);
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v := (select id from public.events where slug='legacy-event');
  perform test.works('N2 approver can return a legacy published row to draft', format($q$select public.cms_transition('events', %L, 'revert')$q$, v));
  perform test.works('N3 legacy row can be edited and submitted', format($q$select public.cms_save('events', %L, '{"summary":"updated"}')$q$, v));
  perform test.works('N3b submitted', format($q$select public.cms_transition('events', %L, 'submit')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.works('N4 a different approver can publish the legacy row (it has no creator)', format($q$select public.cms_transition('events', %L, 'publish')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('N5 legacy published service can be archived', format($q$select public.cms_transition('services', %L, 'archive')$q$, (select id from public.services where slug='legacy-service')));
  perform test.check('N6 legacy slugs are unchanged', test.owner_val($q$select count(*)::text from public.events where slug in ('legacy-event','legacy-draft-event')$q$) = '2');
end $$;
reset role;

-- ------------------------------------------------------------------ report
select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
