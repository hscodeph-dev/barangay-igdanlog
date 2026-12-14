-- ============================================================================
-- Phase 16.2.3 - staff names for the CMS screens (additive)
--
-- The CMS list and history show who created or reviewed an item. Row level security
-- lets users read only their own profile, so approvers could not see other people's
-- names. This function returns ONLY id and full name, ONLY for active accounts, and ONLY
-- to signed-in staff who can draft content. It never returns emails or other fields.
--
-- ROLLBACK: drop function if exists public.cms_staff_names(uuid[]);
-- ============================================================================
begin;

create or replace function public.cms_staff_names(p_ids uuid[])
returns table(id uuid, full_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name
  from public.profiles p
  where p.id = any (p_ids[1:100])
    and p.account_status = 'active'
    and (public.has_permission('barangay.draft')
         or public.has_permission('sk.draft')
         or public.has_permission('website.manage'))
$$;

revoke all on function public.cms_staff_names(uuid[]) from public, anon, authenticated;
grant execute on function public.cms_staff_names(uuid[]) to authenticated;

commit;
