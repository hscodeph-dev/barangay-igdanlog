\set ON_ERROR_STOP 1
-- Quick facts and emergency information: selection, publishing, hidden state and the exemption from unpublish-on-edit.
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

insert into public.population_statistics(id, metric_label, metric_value, as_of_date, source_label, publication_status)
  values ('30000000-0000-0000-0000-000000000001', 'Total population', 12450, '2024-12-31', 'Official record', 'published'),
         ('30000000-0000-0000-0000-000000000002', 'Households', 2876, '2024-12-31', 'Official record', 'draft');
insert into public.emergency_contacts(id, name, phone, description, publication_status)
  values ('40000000-0000-0000-0000-000000000001', 'Test office', 'test-number', 'Test description', 'published');

set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');

-- T1: a list only takes items from its own table
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('statistics', '{"visible":true,"items":[{"source":"emergency_contacts","id":"40000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'does not belong');
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('emergency', '{"visible":true,"items":[{"source":"population_statistics","id":"30000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb)$q$, 'does not belong');

-- T2: an unpublished statistic is refused
select pg_temp.expect_fail($q$select public.homepage_list_save_draft('statistics', '{"visible":true,"items":[{"source":"population_statistics","id":"30000000-0000-0000-0000-000000000002","featured":false}]}'::jsonb)$q$, 'no longer published');

-- T3: a verified statistic is saved and published
select public.homepage_list_save_draft('statistics', '{"visible":true,"items":[{"source":"population_statistics","id":"30000000-0000-0000-0000-000000000001","featured":true}]}'::jsonb);
select public.homepage_list_publish('statistics');
reset role;
select 'PASS: quick facts published with the verified statistic' as result where (select jsonb_array_length(settings->'items') from public.homepage_sections where section_key='statistics') = 1
  and (select publication_status from public.homepage_sections where section_key='statistics') = 'published';

-- T4: an existing emergency contact is published; a hidden one is stored with the visible flag false
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select public.homepage_list_save_draft('emergency', '{"visible":true,"items":[{"source":"emergency_contacts","id":"40000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb);
select public.homepage_list_publish('emergency');
select public.homepage_list_save_draft('emergency', '{"visible":false,"items":[]}'::jsonb);
select public.homepage_list_publish('emergency');
reset role;
select 'PASS: hidden emergency section stored with visible flag false' as result where (select settings->>'visible' from public.homepage_sections where section_key='emergency') = 'false'
  and (select enabled from public.homepage_sections where section_key='emergency') = true;

-- T5: anonymous visitors read the published selection
set role anon;
select 'PASS: anon reads published quick facts' as result where (select jsonb_array_length(settings->'items') from public.homepage_sections where section_key='statistics') = 1;
reset role;

-- T6: editing the live row directly keeps it published
update public.homepage_sections set title = 'changed' where section_key = 'statistics';
select 'PASS: quick facts row stays published after direct edit' as result where (select publication_status from public.homepage_sections where section_key='statistics') = 'published';
update public.homepage_sections set title = 'Quick Facts' where section_key = 'statistics';

-- T7: emergency heading and description are published with the list; an overlong heading is refused
set role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001', 'aal2', 'yes');
select pg_temp.expect_fail('select public.homepage_list_save_draft(''emergency'', ''{"visible":true,"heading":"' || repeat('x', 121) || '","body":"","items":[]}''::jsonb)', 'heading must be');
select public.homepage_list_save_draft('emergency', '{"visible":true,"heading":"Emergency hotlines","body":"Verified numbers only.","items":[{"source":"emergency_contacts","id":"40000000-0000-0000-0000-000000000001","featured":false}]}'::jsonb);
select public.homepage_list_publish('emergency');
reset role;
select 'PASS: emergency heading and description published' as result where (select title from public.homepage_sections where section_key='emergency') = 'Emergency hotlines'
  and (select body from public.homepage_sections where section_key='emergency') = 'Verified numbers only.';

select 'ALL STATS AND EMERGENCY TESTS COMPLETED' as result;
