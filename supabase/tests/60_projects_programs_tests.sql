-- Phase 16.2.6 database tests. Run after 10 to 50.
\set ON_ERROR_STOP off
do $$ declare v_proj uuid; v_cat uuid; v_prog uuid; v_ecat uuid; v_upd uuid; begin
  -- A. Projects: status, progress and dates are enforced
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_proj := public.cms_save('projects', null, '{"title":"Road Drainage","summary":"Drainage works","status":"ongoing","progress_percent":40,"start_date":"2026-01-10","target_completion_date":"2026-12-30","featured":true}');
  perform set_config('test.proj', v_proj::text, false);
  perform test.check('A1 Barangay Admin creates an ongoing project', v_proj is not null);
  perform test.raises('A2 an unknown project status is refused', $q$select public.cms_save('projects', null, '{"title":"x","status":"paused"}')$q$, 'projects_status_check');
  perform test.raises('A3 target completion before start is refused', $q$select public.cms_save('projects', null, '{"title":"x","start_date":"2026-05-01","target_completion_date":"2026-01-01"}')$q$, 'projects_check');
  perform test.raises('A4 progress above 100 is refused', $q$select public.cms_save('projects', null, '{"title":"x","progress_percent":101}')$q$, 'progress_percent');
  perform test.raises('A5 a project with a bad image path is refused', $q$select public.cms_save('projects', null, '{"title":"x","image_path":"https://evil.example/a.png"}')$q$, 'Invalid file path');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('A6 Barangay Official can draft a project (for approval)', $q$select public.cms_save('projects', null, '{"title":"Official draft project"}')$q$);
  perform test.raises('A7 Barangay Official cannot publish a project', $q$select public.cms_transition('projects', (select id from public.projects where title='Official draft project'), 'publish')$q$, 'Not authorized');
  reset role;

  -- B. Project publishing uses the two-person rule
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('B1 submit the project', format($q$select public.cms_transition('projects', %L, 'submit')$q$, v_proj));
  perform test.raises('B2 the creator cannot publish it', format($q$select public.cms_transition('projects', %L, 'approve')$q$, v_proj), 'Self-approval');
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.works('B3 another approver approves and publishes', format($q$select public.cms_transition('projects', %L, 'approve')$q$, v_proj));
  perform test.works('B4 publish', format($q$select public.cms_transition('projects', %L, 'publish')$q$, v_proj));
  perform test.as_anon();
  perform test.check('B5 the project is public', (select count(*) from public.projects where id = v_proj) = 1);
  reset role;

  -- C. Program categories and programs
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_cat := public.cms_save('program_categories', null, '{"name":"Health Program"}');
  perform test.check('C1 Barangay Admin creates a program category', v_cat is not null);
  v_prog := public.cms_save('programs', null, format('{"title":"Free Check-up","summary":"Monthly check-up","category_id":"%s"}', v_cat)::jsonb);
  perform test.check('C2 a program in that category is created', v_prog is not null);
  perform test.raises('C3 an unknown category is refused by the database',
    $q$select public.cms_save('programs', null, '{"title":"x","category_id":"d0000000-0000-0000-0000-000000000098"}')$q$, 'violates foreign key');
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.works('C4 Barangay Official can draft a program (for approval)', $q$select public.cms_save('programs', null, '{"title":"Official draft program"}')$q$);
  perform test.raises('C5 Barangay Official cannot create program categories', $q$select public.cms_save('program_categories', null, '{"name":"x"}')$q$, 'Not authorized');
  reset role;

  -- D. Event categories
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_ecat := public.cms_save('event_categories', null, '{"name":"Youth Development"}');
  perform test.check('D1 Barangay Admin creates an event category', v_ecat is not null);
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('D2 Barangay Official cannot create event categories', $q$select public.cms_save('event_categories', null, '{"name":"x"}')$q$, 'Not authorized');
  reset role;

  -- E. Project updates
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v_upd := public.save_project_update(v_proj, null, 'Drainage 50 percent done', 'The first section is complete.', 50);
  perform test.check('E1 Barangay Admin posts an update', v_upd is not null);
  perform test.raises('E2 an empty title is refused', format($q$select public.save_project_update(%L, null, '   ', 'x', 10)$q$, v_proj), 'Title must be');
  perform test.raises('E3 progress above 100 is refused', format($q$select public.save_project_update(%L, null, 'x', 'y', 150)$q$, v_proj), 'progress_percent');
  perform test.works('E4 the update can be edited', format($q$select public.save_project_update(%L, %L, 'Drainage 60 percent done', 'Updated text.', 60)$q$, v_proj, v_upd));
  reset role;
  perform test.check('E5 the edit was saved', test.owner_val(format('select progress_percent::text from public.project_updates where id=%L', v_upd)) = '60');
  perform test.check('E6 the update records who posted it', test.owner_val(format('select created_by::text from public.project_updates where id=%L', v_upd)) = 'a0000000-0000-0000-0000-000000000002');
  perform test.as_anon();
  perform test.check('E7 visitors see the update of a published project', (select count(*) from public.project_updates where id = v_upd) = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('E8 Barangay Official cannot post updates', format($q$select public.save_project_update(%L, null, 'x', 'y', 10)$q$, v_proj), 'Not authorized');
  perform test.as_anon();
  perform test.raises('E9 anonymous cannot post updates', format($q$select public.save_project_update(%L, null, 'x', 'y', 10)$q$, v_proj), 'permission denied');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.works('E10 Barangay Admin removes the update', format($q$select public.delete_project_update(%L)$q$, v_upd));
  reset role;
  perform test.check('E11 it is gone', test.owner_val(format('select count(*)::text from public.project_updates where id=%L', v_upd)) = '0');
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'H4c%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
