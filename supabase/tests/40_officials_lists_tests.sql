-- Phase 16.2.4 part 2 database tests. Run after 10, 20 and 30.
\set ON_ERROR_STOP off
do $$ declare v_off uuid; v_sko uuid; v_c1 uuid; v_c2 uuid; v uuid; begin
  -- committees (fixture, owner role)
  insert into public.committees(name, publication_status) values ('Health Committee','published') returning id into v_c1;
  insert into public.committees(name, publication_status) values ('Youth Committee','published') returning id into v_c2;
  perform set_config('test.c1', v_c1::text, false);
  perform set_config('test.c2', v_c2::text, false);

  -- A. Officials: create, scope and validation
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_off := (select id from public.officials where full_name = 'Maria Santos');
  perform test.check('A1 Barangay Admin has an official to test with', v_off is not null);
  perform test.raises('A2 a barangay official cannot hold an SK position',
    $q$select public.cms_save('officials', null, '{"full_name":"Pedro Reyes","position":"SK Councilor","group_name":"barangay"}')$q$, 'officials_position_chk');
  perform test.raises('A3 term end before term start is refused',
    $q$select public.cms_save('officials', null, '{"full_name":"Ana Cruz","position":"Barangay Councilor","group_name":"barangay","term_start":"2026-07-01","term_end":"2025-01-01"}')$q$, 'officials_check');
  perform test.works('A4 a valid barangay official is created',
    $q$select public.cms_save('officials', null, '{"full_name":"Lito Bautista","position":"Barangay Councilor","group_name":"barangay","term_start":"2026-07-01","term_end":"2029-06-30","display_order":40}')$q$);

  -- B. Committees: assignment rules
  perform test.works('B1 Barangay Admin assigns two committees to a draft official',
    format($q$select public.set_official_committees(%L, array[%L,%L]::uuid[])$q$, v_off, v_c1, v_c2));
  reset role;
  perform test.check('B2 two assignments are stored',
    test.owner_val(format($q$select count(*)::text from public.official_committees where official_id=%L$q$, v_off)) = '2');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('B3 assigning again replaces the list (only one remains)',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v_off, v_c1));
  reset role;
  perform test.check('B4 the replacement left exactly one assignment',
    test.owner_val(format($q$select count(*)::text from public.official_committees where official_id=%L$q$, v_off)) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B5 an unknown committee is refused',
    format($q$select public.set_official_committees(%L, array['d0000000-0000-0000-0000-000000000099']::uuid[])$q$, v_off), 'Unknown committee');
  perform test.works('B6 clearing all committees works',
    format($q$select public.set_official_committees(%L, '{}'::uuid[])$q$, v_off));
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('B7 Barangay Official cannot assign committees',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v_off, v_c1), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.raises('B8 SK Admin cannot change a barangay official',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v_off, v_c1), 'Not authorized');
  perform test.as_anon();
  perform test.raises('B9 anonymous cannot assign committees',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v_off, v_c1), 'permission denied');
  reset role;

  -- C. A published official cannot change committees until returned to draft
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v := (select id from public.officials where full_name = 'Lito Bautista');
  perform test.works('C1 submit the new official', format($q$select public.cms_transition('officials', %L, 'submit')$q$, v));
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.works('C2 another Barangay Admin approves', format($q$select public.cms_transition('officials', %L, 'approve')$q$, v));
  perform test.works('C3 and publishes', format($q$select public.cms_transition('officials', %L, 'publish')$q$, v));
  perform test.raises('C4 committees cannot change while published',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v, v_c1), 'Only draft or rejected');

  -- D. SK officials: SK Admin manages SK officials only
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_sko := public.cms_save('officials', null, '{"full_name":"Juan Dela Cruz","position":"SK Chairperson","group_name":"sk"}');
  perform test.works('D1 SK Admin assigns a committee to their SK official',
    format($q$select public.set_official_committees(%L, array[%L]::uuid[])$q$, v_sko, v_c2));
  perform test.raises('D2 SK Admin cannot change group after creation',
    format($q$select public.cms_save('officials', %L, '{"group_name":"barangay"}')$q$, v_sko), 'cannot be changed');
  reset role;

  -- E. Other lists
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('E1 Barangay Admin creates a facility',
    $q$select public.cms_save('facilities', null, '{"name":"Barangay Hall","description":"Main office","display_order":10}')$q$);
  perform test.works('E2 Barangay Admin creates an achievement with a date',
    $q$select public.cms_save('achievements', null, '{"title":"Clean and Green","description":"Recognized","achieved_on":"2026-03-15"}')$q$);
  perform test.raises('E3 an achievement date in the wrong format is refused by the database',
    $q$select public.cms_save('achievements', null, '{"title":"Bad date","achieved_on":"15/03/2026"}')$q$, 'out of range');
  perform test.works('E4 population statistic with a verified source is created',
    $q$select public.cms_save('population_statistics', null, '{"metric_key":"total_population","metric_label":"Total Population","metric_value":12450,"as_of_date":"2024-12-31","source_label":"Official record"}')$q$);
  perform test.raises('E5 the same statistic and date cannot be entered twice',
    $q$select public.cms_save('population_statistics', null, '{"metric_key":"total_population","metric_label":"Total Population again","metric_value":1,"as_of_date":"2024-12-31","source_label":"x"}')$q$, 'unique');
  perform test.raises('E6 a statistic without a source is refused',
    $q$select public.cms_save('population_statistics', null, '{"metric_key":"households","metric_label":"Households","metric_value":2876,"as_of_date":"2024-12-31","source_label":""}')$q$, 'null value');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('E7 Barangay Official cannot create facilities', $q$select public.cms_save('facilities', null, '{"name":"X"}')$q$, 'Not authorized');

  -- F. Homepage items: simple flow and link rules
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v := public.cms_save('homepage_items', null, '{"section_key":"projects","title":"Road Drainage","progress_percent":70}');
  perform test.check('F1 a project with progress is created', v is not null);
  perform test.works('F2 publish it', format($q$select public.cms_transition('homepage_items', %L, 'publish')$q$, v));
  perform test.works('F3 editing the text returns it to draft',
    format($q$select public.cms_save('homepage_items', %L, '{"summary":"Updated text"}')$q$, v));
  reset role;
  perform test.check('F4 it is draft again', test.owner_val(format('select publication_status from public.homepage_items where id=%L', v)) = 'draft');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('F5 a link to another website is refused by the database',
    $q$select public.cms_save('homepage_items', null, '{"section_key":"news","title":"Link test","destination_href":"https://example.test"}')$q$, 'homepage_items_destination_chk');
  perform test.works('F6 a link to a page on this website is accepted',
    $q$select public.cms_save('homepage_items', null, '{"section_key":"news","title":"Link ok","destination_href":"/news"}')$q$);
  reset role;
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'G2%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
