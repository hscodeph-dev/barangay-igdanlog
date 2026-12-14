-- Phase 16.2.7 part 1 database tests. Run after 10 to 60.
\set ON_ERROR_STOP off
do $$ declare v_t uuid; v_cat uuid; v_sk uuid; begin
  -- A. Tournament records: created by an SK Admin (SK scope)
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_t := public.cms_save('tournaments', null, '{"title":"SK Basketball Cup 2026","sport":"Basketball","format":"single_elimination","description":"Open to all youth 15 to 25","starts_at":"2026-12-10T08:00:00+08:00","ends_at":"2026-12-12T17:00:00+08:00","status":"registration_open"}');
  perform set_config('test.t', v_t::text, false);
  perform test.check('A1 SK Admin creates a tournament', v_t is not null);
  perform test.raises('A2 an unknown format is refused', $q$select public.cms_save('tournaments', null, '{"title":"x","sport":"Chess","format":"swiss"}')$q$, 'tournaments_format_check');
  perform test.raises('A3 an end before the start is refused', $q$select public.cms_save('tournaments', null, '{"title":"x","sport":"Chess","format":"round_robin","starts_at":"2026-12-12T08:00:00+08:00","ends_at":"2026-12-10T08:00:00+08:00"}')$q$, 'tournaments_check');
  perform test.raises('A4 a status that does not exist is refused', $q$select public.cms_save('tournaments', null, '{"title":"x","sport":"Chess","format":"round_robin","status":"finished"}')$q$, 'tournaments_status_check');
  reset role;
  perform test.check('A5 the creator is recorded', test.owner_val(format('select created_by::text from public.tournaments where id=%L', v_t)) = 'a0000000-0000-0000-0000-000000000004');

  -- B. Who may manage tournaments
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  perform test.raises('B1 SK Official cannot create tournaments', $q$select public.cms_save('tournaments', null, '{"title":"x","sport":"Chess","format":"round_robin"}')$q$, 'Not authorized');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B2 Barangay Admin is outside the SK scope', $q$select public.cms_save('tournaments', null, '{"title":"x","sport":"Chess","format":"round_robin"}')$q$, 'Not authorized');
  reset role;

  -- C. Two-person publishing for tournaments
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.works('C1 SK Admin submits', format($q$select public.cms_transition('tournaments', %L, 'submit')$q$, v_t));
  perform test.raises('C2 the creator cannot approve it', format($q$select public.cms_transition('tournaments', %L, 'approve')$q$, v_t), 'Self-approval');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('C3 another approver (Super Admin) approves', format($q$select public.cms_transition('tournaments', %L, 'approve')$q$, v_t));
  perform test.works('C4 and publishes', format($q$select public.cms_transition('tournaments', %L, 'publish')$q$, v_t));
  reset role;
  perform test.as_anon();
  perform test.check('C5 the published tournament is public', (select count(*) from public.tournaments where id = v_t) = 1);
  reset role;

  -- D. Tournament categories (SK scope catalog)
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  v_cat := public.cms_save('tournament_categories', null, '{"name":"Basketball"}');
  perform test.check('D1 SK Admin creates a tournament category (slug generated)', v_cat is not null);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  perform test.raises('D2 SK Official cannot create categories', $q$select public.cms_save('tournament_categories', null, '{"name":"y"}')$q$, 'Not authorized');
  reset role;

  -- E. SK content: an SK Official submits, an SK Admin approves and publishes
  perform test.as_user('a0000000-0000-0000-0000-000000000005');
  v_sk := public.cms_save('sk_content', null, '{"kind":"event","title":"SK Youth Forum 2026","event_at":"2026-12-15T13:00:00+08:00","ends_at":"2026-12-15T16:00:00+08:00"}');
  perform test.works('E1 SK Official drafts an SK event', format($q$select public.cms_transition('sk_content', %L, 'submit')$q$, v_sk));
  perform test.as_user('a0000000-0000-0000-0000-000000000004');
  perform test.works('E2 SK Admin approves', format($q$select public.cms_transition('sk_content', %L, 'approve')$q$, v_sk));
  perform test.works('E3 and publishes', format($q$select public.cms_transition('sk_content', %L, 'publish')$q$, v_sk));
  perform test.raises('E4 an SK event that ends before it starts is refused by the database',
    $q$select public.cms_save('sk_content', null, '{"kind":"event","title":"bad","event_at":"2026-12-15T16:00:00+08:00","ends_at":"2026-12-15T13:00:00+08:00"}')$q$, 'sk_content_check');
  perform test.raises('E5 SK Admin cannot draft barangay announcements', $q$select public.cms_save('announcements', null, '{"title":"x"}')$q$, 'Not authorized');

  -- F. Staff read: drafts stay within the scope
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('F1 a Barangay Official cannot see SK tournament drafts', (select count(*) from public.tournaments where publication_status <> 'published') = 0);
  reset role;
  perform test.as_anon();
  perform test.check('F2 visitors cannot see a draft SK tournament', (select count(*) from public.tournaments where title = 'x') = 0);
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'E5%' ) order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
