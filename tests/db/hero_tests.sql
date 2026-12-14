\set ON_ERROR_STOP 1
-- Replace the stub trigger with the real trigger function from the migration (what production will run).
reset role;
drop trigger if exists homepage_sections_unpublish_on_edit on public.homepage_sections;
create trigger homepage_sections_unpublish_on_edit before update on public.homepage_sections
  for each row execute function public.homepage_unpublish_on_edit();
insert into auth.users(id) values ('aaaaaaaa-0000-0000-0000-000000000001') on conflict do nothing;
insert into storage.objects(bucket_id, name) values ('public-images', '2026/12/11111111-2222-3333-4444-555555555555.jpg');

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

create or replace function pg_temp.good() returns text language sql as $$ select '{"title":"Welcome to Igdanlog","subtitle":"Test subtitle","body":"Test body text","image_path":"2026/12/11111111-2222-3333-4444-555555555555.jpg","settings":{"primary":{"label":"Our Barangay","href":"/about","visible":true},"secondary":{"label":"Services","href":"/services","visible":false},"image_position":"top","overlay":"strong"}}' $$;

-- T1: anonymous visitors cannot read the draft table or the revision table
set role anon;
select pg_temp.expect_fail('select count(*) from public.homepage_hero_drafts', 'permission denied');
select pg_temp.expect_fail('select count(*) from public.homepage_revisions', 'permission denied');
select pg_temp.expect_fail('select public.homepage_hero_publish()', 'permission denied');
select pg_temp.expect_fail('select public.homepage_hero_save_draft(' || quote_literal(pg_temp.good()) || '::jsonb)', 'permission denied');

-- T2: signed-in user without MFA (aal1) is refused
reset role;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal1', 'yes');
select pg_temp.expect_fail('select public.homepage_hero_save_draft(' || quote_literal(pg_temp.good()) || '::jsonb)', 'Multi-factor');

-- T3: user with MFA but without website.manage is refused
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'no');
select pg_temp.expect_fail('select public.homepage_hero_save_draft(' || quote_literal(pg_temp.good()) || '::jsonb)', 'not allowed');

-- T4: authorised super admin saves a valid draft
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_hero_save_draft(pg_temp.good()::jsonb);
select 'PASS: valid draft saved' as result where (select content->>'title' from public.homepage_hero_drafts where section_key='hero') = 'Welcome to Igdanlog';
-- The published hero must be unchanged by a draft save
reset role;
select 'PASS: draft does not change published hero' as result where (select title from public.homepage_sections where section_key='hero') = '';
set role authenticated;

-- T5: unsafe button destinations are rejected
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"https://evil.example","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'Button destinations');
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"//evil.example","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'Button destinations');
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"/a/../b","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'Button destinations');
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"javascript:alert(1)","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'Button destinations');

-- T6: image references must be well formed and uploaded
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":"../../etc/passwd","settings":{"primary":{"label":"a","href":"/a","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'Invalid image reference');
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":"2026/12/99999999-2222-3333-4444-555555555555.jpg","settings":{"primary":{"label":"a","href":"/a","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'not been uploaded');

-- T7: empty heading, bad layout values are rejected
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"/a","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb)$q$, 'heading must be');
select pg_temp.expect_fail($q$select public.homepage_hero_save_draft('{"title":"x","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"/a","visible":true},"secondary":{"label":"b","href":"/x","visible":true},"image_position":"center","overlay":"neon"}}'::jsonb)$q$, 'overlay');

-- T8: publishing without a draft is refused
select public.homepage_hero_publish();  -- publishes the valid draft from T4
select pg_temp.expect_fail('select public.homepage_hero_publish()', 'no draft to publish');

-- T9: after publishing, the live hero matches the draft and a revision was recorded
select 'PASS: publish copies draft to live hero' as result where (select title from public.homepage_sections where section_key='hero') = 'Welcome to Igdanlog'
  and (select publication_status from public.homepage_sections where section_key='hero') = 'published';
select 'PASS: draft removed after publish' as result where not exists (select 1 from public.homepage_hero_drafts where section_key='hero');
select 'PASS: previous (empty) hero kept as a revision' as result where (select count(*) from public.homepage_revisions where section_key='hero') = 1;

-- T10: anonymous visitors see the published hero, never the draft
set role anon;
select 'PASS: anon reads published hero' as result where (select title from public.homepage_sections where section_key='hero') = 'Welcome to Igdanlog';
reset role;

-- T11: editing the live hero row directly must NOT send it back to draft (hero is exempt)
update public.homepage_sections set title = 'Direct edit' where section_key = 'hero';
select 'PASS: hero stays published after edit' as result where (select publication_status from public.homepage_sections where section_key='hero') = 'published';
update public.homepage_sections set title = 'Welcome to Igdanlog' where section_key = 'hero';

-- T12: the original behaviour for other sections is unchanged (edit of a published row still unpublishes it)
insert into public.homepage_sections(section_key, title, body, publication_status) values ('welcome', 'Hi', 'Body', 'published');
update public.homepage_sections set title = 'Changed' where section_key = 'welcome';
select 'PASS: other sections still unpublish on edit' as result where (select publication_status from public.homepage_sections where section_key='welcome') = 'draft';

-- T13: second publish records the first live version, and restore loads it into the draft only
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
set role authenticated;
select public.homepage_hero_save_draft('{"title":"Second version","subtitle":"","body":"Second body","image_path":null,"settings":{"primary":{"label":"Our Barangay","href":"/about","visible":true},"secondary":{"label":"Services","href":"/services","visible":true},"image_position":"center","overlay":"medium"}}'::jsonb);
select public.homepage_hero_publish();
select 'PASS: two revisions recorded' as result where (select count(*) from public.homepage_revisions where section_key='hero') = 2;

-- Restoring the first revision (empty heading) must be refused by validation
select pg_temp.expect_fail(format('select public.homepage_hero_restore_draft(%L)', (select id from public.homepage_revisions where section_key='hero' order by published_at asc limit 1)), 'heading must be');

-- Restoring the second revision (the Welcome version) loads it into the draft; live stays "Second version"
select public.homepage_hero_restore_draft((select id from public.homepage_revisions where section_key='hero' order by published_at desc limit 1));
select 'PASS: restore loads the most recent earlier version into the draft' as result where (select content->>'title' from public.homepage_hero_drafts where section_key='hero') = 'Welcome to Igdanlog';
select 'PASS: live hero unchanged by restore' as result where (select title from public.homepage_sections where section_key='hero') = 'Second version';
select pg_temp.expect_fail('select public.homepage_hero_restore_draft(''00000000-0000-0000-0000-000000000000'')', 'not found');

-- T14: removing the image in the draft is allowed
select public.homepage_hero_save_draft('{"title":"No image","subtitle":"","body":"","image_path":null,"settings":{"primary":{"label":"a","href":"/a","visible":true},"secondary":{"label":"b","href":"/x","visible":false},"image_position":"bottom","overlay":"light"}}'::jsonb);
select 'PASS: image removal saved in draft' as result where (select content->>'image_path' from public.homepage_hero_drafts where section_key='hero') is null;
reset role;
select 'ALL TESTS COMPLETED' as result;
reset role;


