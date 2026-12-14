-- Phase 16.2.12b database tests: website name and tagline. Run after 10 to 110.
\set ON_ERROR_STOP off
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('W1 the Super Admin saves a new name and tagline',
    $q$select public.save_website_identity('Barangay Igdanlog Taguig', 'Sama-sama para sa maunlad na komunidad')$q$);
  reset role;
  perform test.check('W2 the published name is the new one',
    test.owner_val($q$select website_name from public.website_settings where id = true$q$) = 'Barangay Igdanlog Taguig');
  perform test.check('W3 the tagline is saved',
    test.owner_val($q$select tagline from public.website_settings where id = true$q$) = 'Sama-sama para sa maunlad na komunidad');
  perform test.as_anon();
  perform test.check('W4 visitors read the published name', (select website_name from public.website_settings) = 'Barangay Igdanlog Taguig');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('W5 an empty tagline is allowed', $q$select public.save_website_identity('Barangay Igdanlog', '')$q$);
  perform test.raises('W6 a one-letter name is refused', $q$select public.save_website_identity('B', '')$q$, '2 to 100');
  perform test.raises('W7 a tagline over 160 characters is refused', format($q$select public.save_website_identity('Barangay', %L)$q$, repeat('x', 161)), '160');
  perform test.raises('W8 angle brackets are refused', $q$select public.save_website_identity('<b>Barangay</b>', '')$q$, 'cannot contain');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('W9 the Super Admin without MFA is refused', $q$select public.save_website_identity('Barangay X', '')$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('W10 a Barangay Admin cannot change the website name', $q$select public.save_website_identity('Barangay X', '')$q$, 'Not authorized');
  reset role;
  perform test.as_anon();
  perform test.raises('W11 a visitor cannot change the website name', $q$select public.save_website_identity('Barangay X', '')$q$, 'permission denied');
  reset role;
  perform test.check('W12 each save is in the audit log',
    test.owner_val($q$select count(*)::text from public.website_customization_audit where action = 'identity.save'$q$) >= '2');
  perform test.check('W13 the audit keeps lengths, not the text',
    test.owner_val($q$select count(*)::text from public.website_customization_audit where action = 'identity.save' and details::text like '%Taguig%'$q$) = '0');
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^W[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
