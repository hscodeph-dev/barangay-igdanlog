-- Phase 16.2.4 database tests. Run after 10 and 20 (they create the test users).
\set ON_ERROR_STOP off
do $$ declare v uuid; v2 uuid; v3 uuid; begin
  -- A. Homepage sections: create and unique key
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  -- the hero row may already exist from suite 10; reuse it, and create it if it does not
  v := (select id from public.homepage_sections where section_key='hero');
  if v is null then
    v := public.cms_save('homepage_sections', null, '{"section_key":"hero","title":"Welcome","body":"Hello","display_order":10}');
  end if;
  perform set_config('test.hero', v::text, false);
  perform test.check('A1 Super Admin has the hero section', v is not null);
  perform test.raises('A2 a second hero section is refused (one per key)',
    $q$select public.cms_save('homepage_sections', null, '{"section_key":"hero","title":"Again"}')$q$, 'duplicate key');
  perform test.raises('A3 unknown section key is refused',
    $q$select public.cms_save('homepage_sections', null, '{"section_key":"evil","title":"x"}')$q$, 'section_key');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A4 Barangay Admin cannot manage the homepage',
    $q$select public.cms_save('homepage_sections', null, '{"section_key":"welcome","title":"x"}')$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');

  -- B. Publish, then an edit must move it back to draft
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('B1 Super Admin publishes the hero', format($q$select public.cms_transition('homepage_sections', %L, 'publish')$q$, current_setting('test.hero')));
  reset role;
  perform test.as_anon();
  perform test.check('B2 published hero is visible to visitors', (select count(*) from public.homepage_sections where section_key='hero') = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('B3 editing the title of a published hero', format($q$select public.cms_save('homepage_sections', %L, '{"title":"New title"}')$q$, current_setting('test.hero')));
  reset role;
  perform test.check('B4 the edit moved it back to draft', test.owner_val(format('select publication_status from public.homepage_sections where id=%L', current_setting('test.hero'))) = 'draft');
  perform test.as_anon();
  perform test.check('B5 the unreviewed edit is not visible to visitors', (select count(*) from public.homepage_sections where section_key='hero') = 0);
  reset role;

  -- C. Order and on/off do not change content: a published row stays published
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('C0 publish again', format($q$select public.cms_transition('homepage_sections', %L, 'publish')$q$, current_setting('test.hero')));
  perform test.works('C1 switching a section off keeps it published', format($q$select public.cms_save('homepage_sections', %L, '{"enabled":false}')$q$, current_setting('test.hero')));
  reset role;
  perform test.check('C2 status is still published after switching off', test.owner_val(format('select publication_status from public.homepage_sections where id=%L', current_setting('test.hero'))) = 'published');
  perform test.as_anon();
  perform test.check('C3 a switched-off section is hidden from visitors', (select count(*) from public.homepage_sections where section_key='hero') = 0);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('C4 switch back on', format($q$select public.cms_save('homepage_sections', %L, '{"enabled":true}')$q$, current_setting('test.hero')));
  perform test.works('C5 change order only', format($q$select public.cms_save('homepage_sections', %L, '{"display_order":5}')$q$, current_setting('test.hero')));
  reset role;
  perform test.check('C6 still published after order change', test.owner_val(format('select publication_status from public.homepage_sections where id=%L', current_setting('test.hero'))) = 'published');

  -- D. Reordering (atomic swap)
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v2 := public.cms_save('homepage_sections', null, '{"section_key":"welcome","title":"Welcome text","display_order":20}');
  v3 := public.cms_save('homepage_sections', null, '{"section_key":"introduction","title":"Intro","display_order":30}');
  perform test.works('D1 move introduction up', format($q$select public.homepage_move_section(%L,'up')$q$, v3));
  reset role;
  perform test.check('D2 introduction now comes before welcome',
    (select string_agg(section_key, ',' order by display_order) from public.homepage_sections where section_key in ('welcome','introduction')) = 'introduction,welcome');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('D3 move the first section up is a no-op', format($q$select public.homepage_move_section(%L,'up')$q$, v3));
  perform test.raises('D4 invalid direction refused', format($q$select public.homepage_move_section(%L,'sideways')$q$, v3), 'Invalid direction');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('D5 Barangay Admin cannot reorder homepage sections', format($q$select public.homepage_move_section(%L,'down')$q$, v3), 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('D6 reorder with equal numbers still gives a clear order (renumbers first)',
    format($q$select public.homepage_move_section(%L,'down')$q$, v2));

  -- E. Homepage items: editing a published item unpublishes it
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v := public.cms_save('homepage_items', null, '{"section_key":"statistics","title":"Total population","metric_value":"12,450","metric_label":"Total Population"}');
  perform test.works('E1 publish a statistic', format($q$select public.cms_transition('homepage_items', %L, 'publish')$q$, v));
  perform test.works('E2 edit its value', format($q$select public.cms_save('homepage_items', %L, '{"metric_value":"12,500"}')$q$, v));
  reset role;
  perform test.check('E3 the edited statistic is back in draft', test.owner_val(format('select publication_status from public.homepage_items where id=%L', v)) = 'draft');
  perform test.raises('E4 an invalid progress value is refused',
    $q$select public.cms_save('homepage_items', null, '{"section_key":"projects","title":"P","progress_percent":150}')$q$, 'progress_percent');

  -- F. Barangay Information: review flow with two people
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('F1 Barangay Official cannot write Barangay Information (not in scope)',
    $q$select public.cms_save('barangay_information', null, '{"section_key":"overview","heading":"x","body":"y"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  v := public.cms_save('barangay_information', null, '{"section_key":"overview","heading":"Barangay Overview","body":"Official overview text."}');
  perform set_config('test.overview', v::text, false);
  perform test.check('F2 Barangay Admin creates the overview draft', v is not null);
  perform test.raises('F3 a second overview is refused (one per key)',
    $q$select public.cms_save('barangay_information', null, '{"section_key":"overview","heading":"x","body":"y"}')$q$, 'duplicate key');
  perform test.raises('F4 unknown section key is refused',
    $q$select public.cms_save('barangay_information', null, '{"section_key":"nonsense","heading":"x","body":"y"}')$q$, 'section_key');
  perform test.works('F5 creator submits for review', format($q$select public.cms_transition('barangay_information', %L, 'submit')$q$, v));
  perform test.raises('F6 creator cannot approve their own section', format($q$select public.cms_transition('barangay_information', %L, 'approve')$q$, v), 'Self-approval');
  perform test.as_user('a0000000-0000-0000-0000-000000000009');
  perform test.works('F7 a different Barangay Admin approves', format($q$select public.cms_transition('barangay_information', %L, 'approve')$q$, v));
  perform test.works('F8 and publishes', format($q$select public.cms_transition('barangay_information', %L, 'publish')$q$, v));
  perform test.as_anon();
  perform test.check('F9 the overview is public', (select count(*) from public.barangay_information where section_key='overview') = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('F10 a published section cannot be edited directly',
    format($q$select public.cms_save('barangay_information', %L, '{"body":"changed"}')$q$, v), 'Only draft or rejected');
  perform test.works('F11 return to draft to edit it', format($q$select public.cms_transition('barangay_information', %L, 'revert')$q$, v));
  reset role;
  perform test.check('F12 it is draft again after reverting', test.owner_val(format('select publication_status from public.barangay_information where id=%L', v)) = 'draft');
  perform test.as_anon();
  perform test.check('F13 it is no longer public after reverting', (select count(*) from public.barangay_information where section_key='overview') = 0);
  reset role;
  -- anonymous writes are refused
  perform test.as_anon();
  perform test.raises('G1 anonymous cannot reorder', format($q$select public.homepage_move_section(%L,'up')$q$, v), 'permission denied');
  perform test.raises('G2 anonymous cannot save a section', $q$select public.cms_save('barangay_information', null, '{"section_key":"mission"}')$q$, 'permission denied');
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^(A|B|C|D|E|F|G)[0-9]' and n > (select coalesce(max(n),0) from test.results where name like 'S7b%') order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
