\set ON_ERROR_STOP 1
-- Quick access cards: draft, publish, revisions, restore and validation.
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

create or replace function pg_temp.good_cards() returns text language sql as $$
  select '{"visible":true,"cards":[{"title":"Services","description":"Requirements","href":"/services","icon":"services","visible":true},{"title":"Hidden one","description":"","href":"/events","icon":"calendar","visible":false}]}'
$$;

-- T1: anonymous visitors cannot read the drafts or call the functions
set role anon;
select pg_temp.expect_fail('select count(*) from public.homepage_quick_access_drafts', 'permission denied');
select pg_temp.expect_fail('select public.homepage_quick_access_publish()', 'permission denied');
reset role;

-- T2: MFA and permission are enforced
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal1', 'yes');
select pg_temp.expect_fail('select public.homepage_quick_access_save_draft(' || quote_literal(pg_temp.good_cards()) || '::jsonb)', 'Multi-factor');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'no');
select pg_temp.expect_fail('select public.homepage_quick_access_save_draft(' || quote_literal(pg_temp.good_cards()) || '::jsonb)', 'not allowed');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');

-- T3: a valid card list is saved as a draft
select public.homepage_quick_access_save_draft(pg_temp.good_cards()::jsonb);
select 'PASS: quick access draft saved' as result where (select jsonb_array_length(content->'cards') from public.homepage_quick_access_drafts where section_key='quick_access') = 2;

-- T4: validation refuses bad input
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"https://evil.example","icon":"info","visible":true}]}'::jsonb)$q$, 'destinations');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"/a","icon":"<script>","visible":true}]}'::jsonb)$q$, 'icon');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"","description":"","href":"/a","icon":"info","visible":true}]}'::jsonb)$q$, 'titles must be');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"/a/../b","icon":"info","visible":true}]}'::jsonb)$q$, 'destinations');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[]}'::jsonb)$q$, 'at least one card');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true},{"title":"a","description":"","href":"/a","icon":"info","visible":true}]}'::jsonb)$q$, 'up to 7');

-- T5: publishing copies the cards live, including hidden ones
select public.homepage_quick_access_publish();
reset role;
select 'PASS: published cards stored live' as result where (select jsonb_array_length(settings->'cards') from public.homepage_sections where section_key='quick_access') = 2;
select 'PASS: section visible on the public homepage' as result where (select enabled from public.homepage_sections where section_key='quick_access') = true;
select 'PASS: draft removed after publish' as result where not exists (select 1 from public.homepage_quick_access_drafts where section_key='quick_access');

-- T6: anonymous visitors see published cards only
set role anon;
select 'PASS: anon reads published cards' as result where (select jsonb_array_length(settings->'cards') from public.homepage_sections where section_key='quick_access') = 2;
reset role;

-- T7: a direct edit of the live row does not send it back to draft (exempt from unpublish-on-edit)
update public.homepage_sections set body = 'changed' where section_key = 'quick_access';
select 'PASS: quick access stays published after direct edit' as result where (select publication_status from public.homepage_sections where section_key='quick_access') = 'published';
update public.homepage_sections set body = '' where section_key = 'quick_access';

-- T8: hiding the section stores it as disabled
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_quick_access_save_draft('{"visible":false,"cards":[{"title":"Services","description":"","href":"/services","icon":"services","visible":true}]}'::jsonb);
select public.homepage_quick_access_publish();
reset role;
select 'PASS: hidden section stored with visible flag false' as result where (select settings->>'visible' from public.homepage_sections where section_key='quick_access') = 'false';
-- Anonymous visitors must be able to read the row, otherwise the homepage cannot tell hidden from not published.
set role anon;
select 'PASS: anon reads hidden section row' as result where (select settings->>'visible' from public.homepage_sections where section_key='quick_access') = 'false';
reset role;

-- T9: a second publish keeps the earlier version; restore loads it into the draft only
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_quick_access_save_draft(pg_temp.good_cards()::jsonb);
select public.homepage_quick_access_publish();
select 'PASS: revisions recorded' as result where (select count(*) from public.homepage_quick_access_revisions) >= 2;
select public.homepage_quick_access_restore_draft((select id from public.homepage_quick_access_revisions order by published_at asc limit 1));
select 'PASS: restore loads draft, live unchanged' as result where (select content->>'visible' from public.homepage_quick_access_drafts where section_key='quick_access') = 'false'
  and (select enabled from public.homepage_sections where section_key='quick_access') = true;
select pg_temp.expect_fail('select public.homepage_quick_access_restore_draft(''00000000-0000-0000-0000-000000000000'')', 'not found');
-- T10: a custom icon must be a well-formed path to an uploaded image
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"/a","icon":"info","icon_image":"../x.png","visible":true}]}'::jsonb)$q$, 'Invalid icon image');
select pg_temp.expect_fail($q$select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"a","description":"","href":"/a","icon":"info","icon_image":"2026/12/33333333-4444-5555-6666-777777777777.png","visible":true}]}'::jsonb)$q$, 'not been uploaded');
reset role;
insert into storage.objects(bucket_id, name) values ('public-images', '2026/12/33333333-4444-5555-6666-777777777777.png');
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_quick_access_save_draft('{"visible":true,"cards":[{"title":"Custom","description":"","href":"/services","icon":"info","icon_image":"2026/12/33333333-4444-5555-6666-777777777777.png","visible":true}]}'::jsonb);
select public.homepage_quick_access_publish();
reset role;
select 'PASS: custom icon published' as result where (select settings->'cards'->0->>'icon_image' from public.homepage_sections where section_key='quick_access') = '2026/12/33333333-4444-5555-6666-777777777777.png';

reset role;
select 'ALL QUICK ACCESS TESTS COMPLETED' as result;
