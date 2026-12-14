-- Rollback for 202612220001_contact_inquiries_cms.sql
begin;
drop trigger if exists contact_information_unpublish_on_edit on public.contact_information;
drop trigger if exists faqs_unpublish_on_edit on public.faqs;
drop trigger if exists emergency_contacts_unpublish_on_edit on public.emergency_contacts;
drop function if exists public.inquiries_visible();
commit;
