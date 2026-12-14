-- Phase 16.2.12 database tests: navigation, appearance, site details. Run after 10 to 130.
\set ON_ERROR_STOP off
do $$ begin
  -- N. Navigation menu
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('N1 the Super Admin saves the menu', $q$select public.save_navigation_items('[{"label":"Home","href":"/","enabled":true},{"label":"News","href":"/news","enabled":true},{"label":"Contact","href":"/contact","enabled":true}]'::jsonb)$q$);
  reset role;
  perform test.check('N2 three menu items are stored in order', test.owner_val($q$select string_agg(label, ',' order by display_order) from public.navigation_items$q$) = 'Home,News,Contact');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('N3 a disabled item is kept but hidden', $q$select public.save_navigation_items('[{"label":"Home","href":"/","enabled":true},{"label":"Events","href":"/events","enabled":false}]'::jsonb)$q$);
  reset role;
  perform test.as_anon();
  perform test.check('N4 visitors see only enabled items', (select count(*) from public.navigation_items) = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.raises('N5 an external link is refused', $q$select public.save_navigation_items('[{"label":"Ext","href":"https://evil.example"}]'::jsonb)$q$, 'Link must be a page');
  perform test.raises('N6 an empty label is refused', $q$select public.save_navigation_items('[{"label":"  ","href":"/news"}]'::jsonb)$q$, '1 to 40');
  perform test.raises('N7 a duplicate link is refused', $q$select public.save_navigation_items('[{"label":"A","href":"/news"},{"label":"B","href":"/news"}]'::jsonb)$q$, 'only once');
  perform test.raises('N8 more than 12 items is refused', $q$select public.save_navigation_items((select jsonb_agg(jsonb_build_object('label','x'||g,'href','/p'||g)) from generate_series(1,13) g))$q$, '1 to 12');
  perform test.raises('N9 an empty menu is refused', $q$select public.save_navigation_items('[]'::jsonb)$q$, '1 to 12');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('N10 a Barangay Admin cannot change the menu', $q$select public.save_navigation_items('[{"label":"X","href":"/x"}]'::jsonb)$q$, 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal1');
  perform test.raises('N11 the Super Admin without MFA cannot change the menu', $q$select public.save_navigation_items('[{"label":"X","href":"/x"}]'::jsonb)$q$, 'Not authorized');
  reset role;

  -- A. Appearance
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('A1 colours are saved', $q$select public.save_appearance('#0a6b3f', '#102149', null)$q$);
  perform test.raises('A2 a colour that is not hex is refused', $q$select public.save_appearance('green', '#102149', null)$q$, 'six-digit hex');
  perform test.raises('A3 an external hero image is refused', $q$select public.save_appearance('#0a6b3f', '#102149', 'https://evil.example/a.jpg')$q$, 'uploaded photo');
  perform test.works('A4 an uploaded hero photo is accepted', $q$select public.save_appearance('#0a6b3f', '#102149', '/media/public-images/2026/12/x.webp')$q$);
  reset role;
  perform test.check('A5 the saved colour is stored in upper case', test.owner_val($q$select primary_color from public.website_appearance where id = true$q$) = '#0A6B3F');
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A6 a Barangay Admin cannot change appearance', $q$select public.save_appearance('#000000', '#000000', null)$q$, 'Not authorized');
  reset role;

  -- S. Site details and social links
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('S1 contact details and footer text are saved', $q$select public.save_site_details('hall@example.test', '(02) 8123-4567', 'Serbisyong tapat at maayos.', '[{"platform":"facebook","url":"https://www.facebook.com/igdanlog","enabled":true}]'::jsonb)$q$);
  perform test.raises('S2 a bad email is refused', $q$select public.save_site_details('not-an-email', null, null, null)$q$, 'valid contact email');
  perform test.raises('S3 a social link that is not https is refused', $q$select public.save_site_details(null, null, null, '[{"platform":"youtube","url":"http://youtube.com/x","enabled":true}]'::jsonb)$q$, 'https://');
  perform test.raises('S4 an enabled link with no address is refused', $q$select public.save_site_details(null, null, null, '[{"platform":"tiktok","url":"","enabled":true}]'::jsonb)$q$, 'Add the link');
  perform test.raises('S5 an unknown platform is refused', $q$select public.save_site_details(null, null, null, '[{"platform":"myspace","url":"https://x.example","enabled":true}]'::jsonb)$q$, 'Unknown social platform');
  reset role;
  perform test.as_anon();
  perform test.check('S6 visitors see the enabled social link only', (select count(*) from public.social_media_links) = 1);
  perform test.check('S7 visitors see the footer text', (select footer_text from public.website_settings) = 'Serbisyong tapat at maayos.');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('S8 a Barangay Official cannot change site details', $q$select public.save_site_details(null, null, 'x', null)$q$, 'Not authorized');
  reset role;

  -- Audit: each save is recorded, without the values
  perform test.check('AU1 saves are in the website audit log',
    test.owner_val($q$select count(*)::text from public.website_customization_audit where action in ('navigation.save','appearance.save','site.save')$q$) >= '3');
  perform test.check('AU2 the audit does not store the footer or email text',
    test.owner_val($q$select count(*)::text from public.website_customization_audit where details::text like '%Serbisyong%' or details::text like '%hall@example%'$q$) = '0');
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where name ~ '^(N|A|S|AU)[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
