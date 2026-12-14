-- ============================================================================
-- Phase 16.2.4 (part 2) - Officials committees (additive)
--
-- 1. Staff can read the list of committees (needed to choose them). Visitors still
--    see only published committees, as before.
-- 2. set_official_committees(): replaces an official's committees in one call, with
--    the same rules as editing the official: the right scope, a draft or rejected
--    official, and creators only for their own items. Every change is logged.
--
-- ROLLBACK: 202612160001_officials_committees_cms_rollback.sql
-- ============================================================================
begin;

-- Position must match the group (checked for new and changed rows; existing rows are not re-checked).
alter table public.officials drop constraint if exists officials_position_chk;
alter table public.officials add constraint officials_position_chk check (
  (group_name = 'barangay' and position in ('Barangay Captain','Barangay Councilor','Barangay Secretary','Barangay Treasurer'))
  or (group_name = 'sk' and position in ('SK Chairperson','SK Councilor'))
) not valid;

-- Homepage links must be a page on this website (starts with a single /).
alter table public.homepage_items drop constraint if exists homepage_items_destination_chk;
alter table public.homepage_items add constraint homepage_items_destination_chk check (
  destination_href is null or destination_href ~ '^/[^/]'
) not valid;

drop policy if exists committees_staff_read on public.committees;
create policy committees_staff_read on public.committees for select to authenticated
  using (public.has_permission('barangay.draft') or public.has_permission('sk.draft') or public.has_permission('website.manage'));

create or replace function public.set_official_committees(p_official uuid, p_committees uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_group text;
  v_status text;
  v_creator uuid;
  v_wanted uuid[] := coalesce(p_committees, '{}'::uuid[]);
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;
  select group_name, publication_status, created_by into v_group, v_status, v_creator
    from public.officials where id = p_official for update;
  if not found then raise exception 'Record not found'; end if;

  if not public.cms_can('officials', 'draft', v_group) then raise exception 'Not authorized'; end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'Only draft or rejected content can be edited. Return it to draft first.';
  end if;
  if not public.cms_can('officials', 'approve', v_group) and v_creator is distinct from v_actor then
    raise exception 'You can only edit content you created';
  end if;
  if exists (select 1 from unnest(v_wanted) c where not exists (select 1 from public.committees k where k.id = c)) then
    raise exception 'Unknown committee';
  end if;

  delete from public.official_committees where official_id = p_official;
  insert into public.official_committees(official_id, committee_id)
    select distinct p_official, c from unnest(v_wanted) as c;

  perform public.cms_log('cms.committees', p_official,
    jsonb_build_object('table', 'officials', 'count', cardinality(v_wanted)));
end $$;

revoke all on function public.set_official_committees(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.set_official_committees(uuid, uuid[]) to authenticated;

commit;
