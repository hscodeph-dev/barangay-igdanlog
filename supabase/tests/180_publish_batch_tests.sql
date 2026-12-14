-- Phase 16.2.17 database tests: publish selected content in one step. Run after 10 to 170.
\set ON_ERROR_STOP off
do $$ declare v_a uuid; v_b uuid; v_c uuid; v_d uuid; r jsonb; begin
  -- A Super Admin publishes a batch: own draft and another person's draft
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_a := public.cms_save('announcements', null, '{"title":"Batch own"}');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_b := public.cms_save('news', null, '{"title":"Batch from admin"}');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  r := public.publish_content_batch(jsonb_build_array(jsonb_build_object('table','announcements','id',v_a), jsonb_build_object('table','news','id',v_b)));
  perform test.check('P1 the Super Admin publishes both items in one step', (r->0->>'ok')::boolean and (r->1->>'ok')::boolean);
  reset role;
  perform test.check('P2 both are published', test.owner_val(format($q$select (select publication_status from public.announcements where id=%L)||'/'||(select publication_status from public.news where id=%L)$q$, v_a, v_b)) = 'published/published');

  -- A Barangay Admin cannot publish their own draft: it fails and stays a draft
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_c := public.cms_save('announcements', null, '{"title":"Batch BA own"}');
  r := public.publish_content_batch(jsonb_build_array(jsonb_build_object('table','announcements','id',v_c)));
  perform test.check('P3 a Barangay Admin cannot publish their own draft in a batch', (r->0->>'ok')::boolean = false);
  perform test.check('P4 the item is still a draft after the failed batch step', (select publication_status from public.announcements where id = v_c) = 'draft');
  reset role;

  -- A Barangay Official cannot approve, so the batch stops at review and the item stays a draft
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  v_d := public.cms_save('announcements', null, '{"title":"Batch official"}');
  r := public.publish_content_batch(jsonb_build_array(jsonb_build_object('table','announcements','id',v_d)));
  perform test.check('P5 a Barangay Official cannot publish a batch', (r->0->>'ok')::boolean = false);
  perform test.check('P6 the official item is not left half-way (still a draft)', (select publication_status from public.announcements where id = v_d) = 'draft');
  reset role;

  -- Mixed batch: one failure does not stop the others
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_a := public.cms_save('services', null, '{"title":"Batch mixed"}');
  r := public.publish_content_batch(jsonb_build_array(
    jsonb_build_object('table','profiles','id',v_a),
    jsonb_build_object('table','services','id',v_a),
    jsonb_build_object('table','services','id','d0000000-0000-0000-0000-000000000077')));
  perform test.check('P7 a non-content table is refused for that item only', (r->0->>'ok')::boolean = false and (r->0->>'error') like '%Unknown content type%');
  perform test.check('P8 the valid item in the same batch is published', (r->1->>'ok')::boolean = true);
  perform test.check('P9 a missing item is reported, not published', (r->2->>'ok')::boolean = false and (r->2->>'error') like '%Record not found%');
  reset role;

  -- Limits and access
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('P10 an empty batch is refused', $q$select public.publish_content_batch('[]'::jsonb)$q$, 'Choose between');
  reset role;
  perform test.as_anon();
  perform test.raises('P11 visitors cannot run the batch', $q$select public.publish_content_batch('[{"table":"news","id":"d0000000-0000-0000-0000-000000000001"}]'::jsonb)$q$, 'permission denied');
  reset role;
end $$;
reset role;
select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^P[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
