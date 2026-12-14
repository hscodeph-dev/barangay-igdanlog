-- Phase 16.2.5 database tests. Run after 10 to 40.
\set ON_ERROR_STOP off
do $$ declare v_svc uuid; v_cat uuid; begin
  -- A. Services: procedure steps are stored as an ordered list
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_svc := public.cms_save('services', null, '{"title":"Barangay Clearance","summary":"Proof of residency and good standing","procedure_steps":["Go to the Barangay Hall","Fill out the form","Pay the fee"]}');
  perform set_config('test.svc', v_svc::text, false);
  perform test.check('A1 service created by Barangay Admin', v_svc is not null);
  reset role;
  perform test.check('A2 three procedure steps are stored in order',
    test.owner_val(format($q$select jsonb_array_length(procedure_steps)::text||':'||(procedure_steps->>0) from public.services where id=%L$q$, v_svc)) = '3:Go to the Barangay Hall');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A3 procedure steps must be a list (refused by the database)',
    format($q$select public.cms_save('services', %L, '{"procedure_steps":"just one text"}')$q$, v_svc), 'procedure_steps');

  -- B. Requirements: replace the whole list in one call
  perform test.works('B1 Barangay Admin sets two requirements',
    format($q$select public.set_service_requirements(%L, array['Valid ID','Cedula']::text[])$q$, v_svc));
  reset role;
  perform test.check('B2 two requirements are stored',
    test.owner_val(format($q$select count(*)::text from public.service_requirements where service_id=%L$q$, v_svc)) = '2');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('B3 replacing leaves exactly the new list',
    format($q$select public.set_service_requirements(%L, array['Valid government ID']::text[])$q$, v_svc));
  reset role;
  perform test.check('B4 one requirement remains',
    test.owner_val(format($q$select count(*)::text from public.service_requirements where service_id=%L$q$, v_svc)) = '1');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B5 a requirement over 300 characters is refused',
    format($q$select public.set_service_requirements(%L, array[%L]::text[])$q$, v_svc, repeat('x', 301)), 'at most 300');
  perform test.raises('B6 more than 30 requirements is refused',
    format($q$select public.set_service_requirements(%L, (select array_agg('r'||g) from generate_series(1,31) g)::text[])$q$, v_svc), 'Too many');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('B7 Barangay Official cannot manage service requirements',
    format($q$select public.set_service_requirements(%L, array['x']::text[])$q$, v_svc), 'Not authorized');
  perform test.as_anon();
  perform test.raises('B8 anonymous cannot manage service requirements',
    format($q$select public.set_service_requirements(%L, array['x']::text[])$q$, v_svc), 'permission denied');
  reset role;

  -- C. Staff can read requirements of a draft; visitors cannot
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.check('C1 another approver can read the draft requirements',
    (select count(*) from public.service_requirements where service_id = v_svc) = 1);
  perform test.as_anon();
  perform test.check('C2 visitors cannot see a draft service''s requirements',
    (select count(*) from public.service_requirements where service_id = v_svc) = 0);
  reset role;

  -- D. A published service cannot change its requirements until returned to draft
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('D1 submit', format($q$select public.cms_transition('services', %L, 'submit')$q$, v_svc));
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.works('D2 another approver approves', format($q$select public.cms_transition('services', %L, 'approve')$q$, v_svc));
  perform test.works('D3 and publishes', format($q$select public.cms_transition('services', %L, 'publish')$q$, v_svc));
  perform test.raises('D4 requirements cannot change while published',
    format($q$select public.set_service_requirements(%L, array['x']::text[])$q$, v_svc), 'Only draft or rejected');
  perform test.as_anon();
  perform test.check('D5 the published service is public with its requirement', (select count(*) from public.service_requirements where service_id = v_svc) = 1);
  reset role;

  -- E. Category lists (catalog flow: no status, delete only)
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_cat := public.cms_save('news_categories', null, '{"name":"Health Updates"}');
  perform test.check('E1 Barangay Admin creates a news category', v_cat is not null);
  reset role;
  perform test.check('E2 its slug was generated from the name',
    test.owner_val(format($q$select slug from public.news_categories where id=%L$q$, v_cat)) like 'health-updates-%');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('E3 Barangay Official cannot create news categories',
    $q$select public.cms_save('news_categories', null, '{"name":"Nope"}')$q$, 'Not authorized');
  perform test.raises('E4 Barangay Official cannot delete a category',
    format($q$select public.cms_transition('news_categories', %L, 'delete')$q$, v_cat), 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('E5 catalog lists have no publish action',
    format($q$select public.cms_transition('news_categories', %L, 'publish')$q$, v_cat), 'no publication workflow');
  perform test.works('E6 Barangay Admin deletes the category',
    format($q$select public.cms_transition('news_categories', %L, 'delete')$q$, v_cat));
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'H4c%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
