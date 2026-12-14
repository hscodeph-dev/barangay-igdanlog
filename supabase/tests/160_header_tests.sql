-- Phase 16.2.15 database tests: Instagram social link. Run after 10 to 150.
\set ON_ERROR_STOP off
do $$ begin
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('I1 Instagram can be saved as an enabled social link',
    $q$select public.save_site_details(null, null, null, '[{"platform":"instagram","url":"https://www.instagram.com/igdanlog","enabled":true}]'::jsonb)$q$);
  perform test.raises('I2 an unknown platform is still refused', $q$select public.save_site_details(null, null, null, '[{"platform":"myspace","url":"https://x.example","enabled":true}]'::jsonb)$q$, 'Unknown social platform');
  reset role;
  perform test.as_anon();
  perform test.check('I3 visitors see the enabled Instagram link', (select count(*) from public.social_media_links where platform = 'instagram') = 1);
  reset role;
end $$;
reset role;
select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^I[0-9]' order by n;
