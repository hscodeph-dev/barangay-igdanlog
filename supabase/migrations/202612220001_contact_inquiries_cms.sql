-- ============================================================================
-- Phase 16.2.9 - Contact inquiries: visibility check for the admin screen (additive)
--
-- inquiries_visible() tells the admin screen whether the signed-in user may read
-- inquiries (the inquiries.read permission, with MFA for the Super Admin). The screen
-- shows a clear "no access" message instead of an empty list.
-- Inquiry personal data is never returned by this function.
--
-- ROLLBACK: drop the three triggers above, then drop function if exists public.inquiries_visible();
-- ============================================================================
begin;

create or replace function public.inquiries_visible()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.has_permission('inquiries.read'), false)
$$;

-- Published contact details, FAQs and hotlines follow the same rule as homepage content:
-- changing the text of a published item returns it to draft, so it does not go live unreviewed.
drop trigger if exists contact_information_unpublish_on_edit on public.contact_information;
create trigger contact_information_unpublish_on_edit before update on public.contact_information
  for each row execute function public.homepage_unpublish_on_edit();
drop trigger if exists faqs_unpublish_on_edit on public.faqs;
create trigger faqs_unpublish_on_edit before update on public.faqs
  for each row execute function public.homepage_unpublish_on_edit();
drop trigger if exists emergency_contacts_unpublish_on_edit on public.emergency_contacts;
create trigger emergency_contacts_unpublish_on_edit before update on public.emergency_contacts
  for each row execute function public.homepage_unpublish_on_edit();

revoke all on function public.inquiries_visible() from public, anon;
grant execute on function public.inquiries_visible() to authenticated;

commit;
