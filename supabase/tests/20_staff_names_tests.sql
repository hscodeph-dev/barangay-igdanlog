-- Phase 16.2.3 database tests. Run AFTER 10_cms_tests.sql (it reuses the test helpers).
\set ON_ERROR_STOP off
do $$ begin
  update public.profiles set full_name = 'Admin Ana'   where id = 'a0000000-0000-0000-0000-000000000002';
  update public.profiles set full_name = 'Official Ben' where id = 'a0000000-0000-0000-0000-000000000003';
  update public.profiles set full_name = 'Suspended Sam' where id = 'a0000000-0000-0000-0000-000000000008';
  update public.profiles set full_name = 'Pending Pat'  where id = 'a0000000-0000-0000-0000-000000000007';
end $$;

do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('S1 Barangay Admin can resolve staff names',
    (select count(*) from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000003']::uuid[])) = 2);
  perform test.check('S1b the names are returned',
    (select full_name from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000003']::uuid[])) = 'Official Ben');
  perform test.check('S2 suspended and pending accounts are not returned',
    (select count(*) from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000008','a0000000-0000-0000-0000-000000000007']::uuid[])) = 0);
  perform test.check('S3 result has exactly two columns (id and full_name, never email)',
    (select count(*) from (select * from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000002']::uuid[])) t, lateral jsonb_object_keys(to_jsonb(t)) k) = 2);
  perform test.as_user('a0000000-0000-0000-0000-000000000006');
  perform test.check('S4 Content Editor can resolve staff names',
    (select count(*) from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000002']::uuid[])) = 1);
  perform test.as_user('a0000000-0000-0000-0000-000000000007');
  perform test.check('S5 pending account gets nothing',
    (select count(*) from public.cms_staff_names(array['a0000000-0000-0000-0000-000000000002']::uuid[])) = 0);
  perform test.as_anon();
  perform test.raises('S6 anonymous cannot call it', $q$select * from public.cms_staff_names(array[gen_random_uuid()])$q$, 'permission denied');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('S7 null list returns nothing', (select count(*) from public.cms_staff_names(null)) = 0);
  perform test.check('S7b empty list returns nothing', (select count(*) from public.cms_staff_names(array[]::uuid[])) = 0);
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name like 'S%' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
