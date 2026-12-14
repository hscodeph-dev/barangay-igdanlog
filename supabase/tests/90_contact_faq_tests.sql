-- Phase 16.2.9 database tests. Run after 10 to 80.
\set ON_ERROR_STOP off
do $$ declare v_faq uuid; v_em uuid; v_inq uuid; v_const uuid := '00000000-0000-0000-0000-000000000001'; begin
  -- A. Contact information (single record, simple flow)
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.works('A1 Super Admin saves the contact information', $q$select public.cms_save('contact_information', null, '{"phone":"(02) 8123-4567","email":"hall@example.test","address":"Barangay Hall, Igdanlog"}')$q$);
  perform test.raises('A2 a map link that is not Google Maps is refused by the database',
    $q$select public.cms_save('contact_information', null, '{"map_url":"https://evil.example/maps"}')$q$, 'map_url');
  perform test.works('A3 a Google Maps link is accepted', $q$select public.cms_save('contact_information', null, '{"map_url":"https://www.google.com/maps/place/Igdanlog"}')$q$);
  perform test.works('A4 the contact information is published', format($q$select public.cms_transition('contact_information', %L, 'publish')$q$, v_const));
  reset role;
  perform test.as_anon();
  perform test.check('A5 visitors see the published contact information', (select count(*) from public.contact_information where phone is not null) = 1);
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.raises('A6 Barangay Admin is outside the website scope', $q$select public.cms_save('contact_information', null, '{"phone":"x"}')$q$, 'Not authorized');
  reset role;

  -- B. FAQs and emergency hotlines (simple flow)
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_faq := public.cms_save('faqs', null, '{"question":"What are the office hours?","answer":"Monday to Friday, 8 AM to 5 PM."}');
  perform test.check('B1 an FAQ is created', v_faq is not null);
  perform test.works('B2 the FAQ is published', format($q$select public.cms_transition('faqs', %L, 'publish')$q$, v_faq));
  perform test.works('B3 editing the answer returns it to draft', format($q$select public.cms_save('faqs', %L, '{"answer":"Monday to Friday."}')$q$, v_faq));
  reset role;
  perform test.check('B4 the edited FAQ is draft again', test.owner_val(format('select publication_status from public.faqs where id=%L', v_faq)) = 'draft');
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  v_em := public.cms_save('emergency_contacts', null, '{"name":"Barangay Tanod","phone":"(02) 8789-3200","description":"Community patrol"}');
  perform test.works('B5 an emergency hotline is published', format($q$select public.cms_transition('emergency_contacts', %L, 'publish')$q$, v_em));
  perform test.raises('B6 a hotline needs a phone number', $q$select public.cms_save('emergency_contacts', null, '{"name":"No phone"}')$q$, 'null value');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.raises('B7 Barangay Official cannot manage hotlines', $q$select public.cms_save('emergency_contacts', null, '{"name":"x","phone":"1"}')$q$, 'Not authorized');
  reset role;
  perform test.as_anon();
  perform test.check('B8 visitors see the published hotline', (select count(*) from public.emergency_contacts where name = 'Barangay Tanod') = 1);
  reset role;

  -- C. Inquiries: private data, visible only with the inquiry permission
  perform test.as_anon();
  v_inq := public.submit_contact_inquiry('Resident Name', 'resident@example.test', '', 'Question', 'Hello, when is the clearance office open?');
  perform set_config('test.inq', v_inq::text, false);
  perform test.check('C1 a visitor can still send an inquiry', v_inq is not null);
  perform test.raises('C2 a visitor cannot read inquiries', $q$select count(*) from public.contact_inquiries$q$, 'permission denied');
  perform test.raises('C3 a visitor cannot call the visibility check', $q$select public.inquiries_visible()$q$, 'permission denied');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000003');
  perform test.check('C4 a Barangay Official cannot see inquiries', (select count(*) from public.contact_inquiries) = 0);
  perform test.check('C5 the visibility check says no for a Barangay Official', public.inquiries_visible() = false);
  perform test.raises('C6 a Barangay Official cannot change an inquiry', format($q$select public.set_inquiry_status(%L, 'resolved')$q$, v_inq), 'Not authorized');
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000002');
  perform test.check('C7 a Barangay Admin can see inquiries', public.inquiries_visible() = true);
  perform test.works('C8 the inquiry is marked in progress', format($q$select public.set_inquiry_status(%L, 'in_progress')$q$, v_inq));
  perform test.raises('C9 an unknown status is refused', format($q$select public.set_inquiry_status(%L, 'closed')$q$, v_inq), 'Invalid status');
  perform test.raises('C10 an inquiry must be archived before it can be deleted', format($q$select public.delete_inquiry(%L)$q$, v_inq), 'Only archived');
  perform test.works('C11 it is resolved, then archived', format($q$select public.set_inquiry_status(%L, 'resolved')$q$, v_inq));
  perform test.works('C12 and archived', format($q$select public.set_inquiry_status(%L, 'archived')$q$, v_inq));
  perform test.works('C13 an archived inquiry is deleted', format($q$select public.delete_inquiry(%L)$q$, v_inq));
  reset role;
  perform test.as_user('a0000000-0000-0000-0000-000000000001','aal2');
  perform test.check('C14 status changes are in the audit log without the personal details',
    (select count(*) from public.activity_logs where action like 'inquiry.%' and details::text not like '%resident@example%') >= 3);
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name, case when ok then '' else detail end as detail
from test.results where n > (select coalesce(max(n),0) from test.results where name like 'S5%' and false) and name ~ '^(A|B|C)[0-9]' order by n;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from test.results;
