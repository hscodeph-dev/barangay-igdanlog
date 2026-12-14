-- Phase 16.2.16 database tests: activity log filter, export and clearing. Run LAST (the final check clears all).
\set ON_ERROR_STOP off
do $$ declare v_n integer; v_before bigint; begin
  -- fixtures at exact Manila times (UTC+8)
  insert into public.activity_logs(actor_id, action, target_id, details, created_at) values
    ('a0000000-0000-0000-0000-000000000001', 'test.before', null, '{}', '2001-03-09 23:59:59+08'),
    ('a0000000-0000-0000-0000-000000000001', 'test.first', null, '{}', '2001-03-10 00:00:00+08'),
    ('a0000000-0000-0000-0000-000000000001', 'test.lastsecond', null, '{}', '2001-03-14 23:59:59.999+08'),
    ('a0000000-0000-0000-0000-000000000001', 'test.after', null, '{}', '2001-03-15 00:00:00+08');

  -- A. Filtering on the stored timestamps, end date included
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  select count(*) into v_n from public.admin_activity_list('2001-03-10 00:00:00+08', '2001-03-15 00:00:00+08', 0, 100) where action like 'test.%';
  perform test.check('A1 the range 10 to 14 December (Manila) keeps the first and last-second records and drops the others', v_n = 2);
  select count(*) into v_n from public.admin_activity_list('2001-03-14 00:00:00+08', '2001-03-15 00:00:00+08', 0, 100) where action like 'test.%';
  perform test.check('A2 a single date (14 December) includes 23:59:59.999 on that day', v_n = 1);
  select count(*) into v_n from public.admin_activity_list('2001-01-01 00:00:00+08', '2002-01-01 00:00:00+08', 0, 100) where action like 'test.%';
  perform test.check('A3 a wide window lists every record in it', v_n = 4);
  perform test.check('A4 paging returns the requested number of rows',
    (select count(*) from public.admin_activity_list(null, null, 0, 2)) = 2);
  perform test.check('A5 a page size below 1 is corrected to 1', (select count(*) from public.admin_activity_list(null,null,0,0)) = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('A6 a Super Admin without MFA cannot list the log', $q$select * from public.admin_activity_list(null,null,0,10)$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A7 a Barangay Admin cannot list the log', $q$select * from public.admin_activity_list(null,null,0,10)$q$, 'Not authorized');
  reset role;
  perform test.as_anon();
  perform test.raises('A8 visitors cannot list the log', $q$select * from public.admin_activity_list(null,null,0,10)$q$, 'permission denied');
  reset role;

  -- B. Export follows the same filter
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  select count(*) into v_n from public.admin_activity_export('2001-03-10 00:00:00+08', '2001-03-15 00:00:00+08') where action like 'test.%';
  perform test.check('B1 the export of a range has only the records in that range', v_n = 2);
  select count(*) into v_n from public.admin_activity_export('2001-01-01 00:00:00+08', '2002-01-01 00:00:00+08') where action like 'test.%';
  perform test.check('B2 the export of a wide window has every record in it', v_n = 4);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('B3 a Barangay Admin cannot export the log', $q$select * from public.admin_activity_export(null,null)$q$, 'Not authorized');
  reset role;

  -- C. Clearing needs the right confirmation and only removes the selected records
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('C1 clearing a range needs the word CLEAR', $q$select public.admin_clear_activity('2001-03-10 00:00:00+08','2001-03-15 00:00:00+08','yes')$q$, 'Type CLEAR');
  perform test.raises('C2 clearing everything needs CLEAR ALL', $q$select public.admin_clear_activity(null,null,'CLEAR')$q$, 'Type CLEAR ALL');
  perform test.raises('C3 an end date before the start date is refused', $q$select public.admin_clear_activity('2001-03-15 00:00:00+08','2001-03-10 00:00:00+08','CLEAR')$q$, 'end must be after');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('C4 a Barangay Admin cannot clear the log', $q$select public.admin_clear_activity('2001-03-10 00:00:00+08','2001-03-15 00:00:00+08','CLEAR')$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('C5 a Super Admin without MFA cannot clear the log', $q$select public.admin_clear_activity('2001-03-10 00:00:00+08','2001-03-15 00:00:00+08','CLEAR')$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_n := public.admin_clear_activity('2001-03-10 00:00:00+08', '2001-03-15 00:00:00+08', 'CLEAR');
  perform test.check('C6 the range clear removes exactly the two records in range', v_n = 2);
  reset role;
  perform test.check('C7 records outside the range are kept',
    test.owner_val($q$select count(*)::text from public.activity_logs where action in ('test.before','test.after')$q$) = '2');
  perform test.check('C8 the clear is recorded in the protected audit with its count and scope',
    test.owner_val($q$select scope||':'||deleted_count::text from public.activity_clear_audit order by created_at desc limit 1$q$) = 'range:2');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('C9 a Barangay Admin cannot read the clear audit', (select count(*) from public.activity_clear_audit) = 0);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  begin
    delete from public.activity_logs where action = 'test.before';
    get diagnostics v_n = row_count;
  exception when others then v_n := 0;
  end;
  perform test.check('C10 direct deletes from the log are still blocked (only the controlled clear works)', v_n = 0);
  reset role;
end $$;
reset role;

-- D. Final: clearing everything needs CLEAR ALL. This suite runs last because it empties the log.
do $$ declare v_n integer; begin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_n := public.admin_clear_activity(null, null, 'CLEAR ALL');
  perform test.check('D1 clear everything with CLEAR ALL removes the remaining records', v_n >= 2);
  reset role;
  perform test.check('D2 the clear-all is recorded as scope all',
    test.owner_val($q$select scope from public.activity_clear_audit order by created_at desc limit 1$q$) = 'all');
end $$;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^[ABCD][0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
