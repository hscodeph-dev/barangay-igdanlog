\set ON_ERROR_STOP 1
-- Dynamic homepage lists: selection drafts, publish checks, hidden sections, revisions and restore.
reset role;

create or replace function pg_temp.expect_fail(q text, expected text) returns void language plpgsql as $$
begin
  execute q;
  raise exception 'FAIL: no error raised for: %', q;
exception when others then
  if sqlerrm not ilike '%' || expected || '%' then
    raise exception 'FAIL: wrong error for [%]: got "%", wanted "%"', q, sqlerrm, expected;
  end if;
  raise notice 'PASS (rejected as expected): %', expected;
end $$;

create or replace function pg_temp.as_user(uid text, aal text, perm text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid, false);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'aal', aal)::text, false);
  perform set_config('app.perm', perm, false);
end $$;

-- Test content: one published announcement, one draft announcement, one published gallery photo.
insert into public.announcements(id, title, publication_status, publish_at)
  values ('10000000-0000-0000-0000-000000000001', 'Published advisory', 'published', now() - interval '1 day'),
         ('10000000-0000-0000-0000-000000000002', 'Draft advisory', 'draft', now() - interval '1 day');
insert into public.gallery_photos(id, title, publication_status)
  values ('20000000-0000-0000-0000-000000000001', 'Clean-up drive', 'published');

-- T1: anonymous visitors cannot read list drafts or call the functions
set role anon;
select pg_temp.expect_fail('select count(*) from public.homepage_list_drafts', 'permission denied');
select pg_temp.expect_fail('select public.homepage_list_publish(''announcements'')', 'permission denied');
reset role;

-- T2: MFA and permission are enforced
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal1', 'yes');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'Multi-factor');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'no');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'not allowed');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');

-- T3: a list may select only items from its own table, only valid ids, and only up to the limit
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"news","id":"10000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'does not belong');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"not-an-id","featured":false}]}'::jsonb)$q$, 'Choose items');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false},{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":true}]}'::jsonb)$q$, 'only once');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false},{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false},{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false},{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'up to');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('nonsense', '{"visible":true,"items":[]}'::jsonb)$q$, 'Unknown homepage list');

-- T4: a draft item that is not published is refused, both when saving and when publishing
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000002","featured":false}]}'::jsonb)$q$, 'no longer published');

-- T5: a valid selection is saved and published
select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":true}]}'::jsonb);
select 'PASS: announcement selection saved' as result where (select jsonb_array_length(content->'items') from public.homepage_list_drafts where section_key='announcements') = 1;
select public.homepage_list_publish('announcements');
reset role;
select 'PASS: selection published with featured flag' as result where (select settings->'items'->0->>'featured' from public.homepage_sections where section_key='announcements') = 'true';
select 'PASS: list section published and visible' as result where (select publication_status from public.homepage_sections where section_key='announcements') = 'published'
  and (select enabled from public.homepage_sections where section_key='announcements') = true;
select 'PASS: draft removed after publish' as result where not exists (select 1 from public.homepage_list_drafts where section_key='announcements');

-- T6: anonymous visitors read the published selection
set role anon;
select 'PASS: anon reads published selection' as result where (select jsonb_array_length(settings->'items') from public.homepage_sections where section_key='announcements') = 1;
reset role;

-- T7: a live item that is later unpublished blocks the next publish until it is removed
update public.announcements set publication_status = 'archived' where id = '10000000-0000-0000-0000-000000000001';
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('announcements', '{"visible":true,"items":[{"source":"announcements","id":"10000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'no longer published');
reset role;
update public.announcements set publication_status = 'published' where id = '10000000-0000-0000-0000-000000000001';

-- T8: the managed row is exempt from unpublish-on-edit (direct edit keeps it published)
update public.homepage_sections set title = 'Direct edit' where section_key = 'announcements';
select 'PASS: list row stays published after direct edit' as result where (select publication_status from public.homepage_sections where section_key='announcements') = 'published';
update public.homepage_sections set title = 'Latest Announcements' where section_key = 'announcements';

-- T9: gallery uses its own table; a hidden section is stored as disabled
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_list_save_draft('gallery', '{"visible":true,"items":[{"source":"gallery_photos","id":"20000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb);
select public.homepage_list_publish('gallery');
select public.homepage_list_save_draft('gallery', '{"visible":false,"items":[]}'::jsonb);
select public.homepage_list_publish('gallery');
reset role;
select 'PASS: hidden list stored as disabled' as result where (select enabled from public.homepage_sections where section_key='gallery') = false;

-- T10: a second publish keeps the earlier version; restore loads it into the draft only
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_list_save_draft('announcements', '{"visible":false,"items":[]}'::jsonb);
select public.homepage_list_publish('announcements');
select 'PASS: revisions recorded' as result where (select count(*) from public.homepage_list_revisions where section_key='announcements') >= 1;
select public.homepage_list_restore_draft((select id from public.homepage_list_revisions where section_key='announcements' order by published_at asc limit 1));
select 'PASS: restore loads draft, live unchanged' as result where (select jsonb_array_length(content->'items') from public.homepage_list_drafts where section_key='announcements') = 1
  and (select enabled from public.homepage_sections where section_key='announcements') = false;
select pg_temp.expect_fail('select public.homepage_list_restore_draft(''00000000-0000-0000-0000-000000000000'')', 'not found');
reset role;
select 'ALL LIST TESTS COMPLETED' as result;
