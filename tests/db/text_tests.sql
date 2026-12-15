\set ON_ERROR_STOP 1
-- Welcome message and introduction: draft, publish, revisions, restore and the unpublish-on-edit exemption.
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

-- T1: anonymous visitors cannot read the text drafts
set role anon;
select pg_temp.expect_fail('select count(*) from public.homepage_text_drafts', 'permission denied');
select pg_temp.expect_fail('select public.homepage_text_publish(''welcome'')', 'permission denied');
reset role;

-- T2: MFA and permission are enforced
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal1', 'yes');
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"x","body":"","visible":true,"button":{"label":"","href":"","visible":false}}'::jsonb)$q$, 'Multi-factor');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'no');
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"x","body":"","visible":true,"button":{"label":"","href":"","visible":false}}'::jsonb)$q$, 'not allowed');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');

-- T3: valid welcome draft saved; unknown section refused
select public.homepage_text_save_draft('welcome', '{"title":"Welcome to our barangay","body":"Please explore our services.","visible":true,"button":{"label":"Services","href":"/services","visible":true}}'::jsonb);
select 'PASS: welcome draft saved' as result where (select content->>'title' from public.homepage_text_drafts where section_key='welcome') = 'Welcome to our barangay';
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('hero', '{"title":"x","body":"","visible":true,"button":{"label":"","href":"","visible":false}}'::jsonb)$q$, 'Unknown homepage section');

-- T4: unsafe button destinations and incomplete visible buttons are refused
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"x","body":"","visible":true,"button":{"label":"a","href":"https://evil.example","visible":true}}'::jsonb)$q$, 'Button destinations');
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"x","body":"","visible":true,"button":{"label":"a","href":"javascript:alert(1)","visible":true}}'::jsonb)$q$, 'Button destinations');
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"x","body":"","visible":true,"button":{"label":"","href":"/about","visible":true}}'::jsonb)$q$, 'visible button needs');
select pg_temp.expect_fail($q$select public.homepage_text_save_draft('welcome', '{"title":"","body":"","visible":true,"button":{"label":"","href":"","visible":false}}'::jsonb)$q$, 'heading must be');

-- T5: publishing without a draft is refused; publishing the welcome draft works
select pg_temp.expect_fail($q$select public.homepage_text_publish('introduction')$q$, 'no draft to publish');
select public.homepage_text_publish('welcome');
reset role;
select 'PASS: welcome published and enabled' as result where (select title from public.homepage_sections where section_key='welcome') = 'Welcome to our barangay'
  and (select publication_status from public.homepage_sections where section_key='welcome') = 'published'
  and (select enabled from public.homepage_sections where section_key='welcome') = true;
select 'PASS: welcome button stored in settings' as result where (select settings->'button'->>'href' from public.homepage_sections where section_key='welcome') = '/services';

-- T6: anonymous visitors see the published welcome text
set role anon;
select 'PASS: anon reads published welcome' as result where (select title from public.homepage_sections where section_key='welcome') = 'Welcome to our barangay';
reset role;

-- T7: editing the live welcome row directly keeps it published (exempt from unpublish-on-edit)
update public.homepage_sections set title = 'Direct edit' where section_key = 'welcome';
select 'PASS: welcome stays published after direct edit' as result where (select publication_status from public.homepage_sections where section_key='welcome') = 'published';
update public.homepage_sections set title = 'Welcome to our barangay' where section_key = 'welcome';

-- T8: introduction can be hidden; its live row follows the visibility flag
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_text_save_draft('introduction', '{"title":"Barangay Igdanlog","body":"Our community.","visible":false,"button":{"label":"","href":"","visible":false}}'::jsonb);
select public.homepage_text_publish('introduction');
reset role;
select 'PASS: hidden introduction stored as disabled' as result where (select enabled from public.homepage_sections where section_key='introduction') = false;

-- T9: revisions recorded; restore loads an earlier version into the draft only
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
-- A first publish of a new section has nothing earlier to keep. A second publish keeps the hidden version.
select public.homepage_text_save_draft('introduction', '{"title":"Barangay Igdanlog","body":"Our community, shown again.","visible":true,"button":{"label":"","href":"","visible":false}}'::jsonb);
select public.homepage_text_publish('introduction');
reset role;
select 'PASS: revisions recorded for both sections' as result where (select count(*) from public.homepage_text_revisions where section_key='welcome') >= 1
  and (select count(*) from public.homepage_text_revisions where section_key='introduction') >= 1;
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_text_restore_draft((select id from public.homepage_text_revisions where section_key='welcome' order by published_at asc limit 1));
select 'PASS: restore loads draft, live unchanged' as result where (select content->>'title' from public.homepage_text_drafts where section_key='welcome') = 'Changed'
  and (select title from public.homepage_sections where section_key='welcome') = 'Welcome to our barangay';
select pg_temp.expect_fail('select public.homepage_text_restore_draft(''00000000-0000-0000-0000-000000000000'')', 'not found');
reset role;
select 'ALL TEXT TESTS COMPLETED' as result;
