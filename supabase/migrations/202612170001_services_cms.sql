-- ============================================================================
-- Phase 16.2.5 - Services requirements (additive)
--
-- 1. set_service_requirements(): replaces a service's requirement list in one call,
--    with the same rules as editing the service (scope, draft or rejected only,
--    creators only for their own items). Every change is logged.
-- 2. Staff can read the requirements of drafts they are allowed to see.
--
-- ROLLBACK: 202612170001_services_cms_rollback.sql
-- ============================================================================
begin;

drop policy if exists service_requirements_staff_read on public.service_requirements;
create policy service_requirements_staff_read on public.service_requirements for select to authenticated
  using (exists (select 1 from public.services s where s.id = service_id and public.cms_can_read('services', s.created_by, null)));

create or replace function public.set_service_requirements(p_service uuid, p_items text[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_status text;
  v_creator uuid;
  v_items text[] := coalesce(p_items, '{}'::text[]);
  v_item text;
  v_n integer := 0;
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;
  select publication_status, created_by into v_status, v_creator
    from public.services where id = p_service for update;
  if not found then raise exception 'Record not found'; end if;

  if not public.cms_can('services', 'draft', null) then raise exception 'Not authorized'; end if;
  if v_status not in ('draft', 'rejected') then
    raise exception 'Only draft or rejected content can be edited. Return it to draft first.';
  end if;
  if not public.cms_can('services', 'approve', null) and v_creator is distinct from v_actor then
    raise exception 'You can only edit content you created';
  end if;
  if cardinality(v_items) > 30 then raise exception 'Too many requirements (maximum 30)'; end if;

  delete from public.service_requirements where service_id = p_service;
  foreach v_item in array v_items loop
    v_item := btrim(v_item);
    if v_item = '' then continue; end if;
    if length(v_item) > 300 then raise exception 'Each requirement must be at most 300 characters'; end if;
    v_n := v_n + 1;
    insert into public.service_requirements(service_id, description, display_order)
      values (p_service, v_item, v_n * 10);
  end loop;

  perform public.cms_log('cms.requirements', p_service, jsonb_build_object('table', 'services', 'count', v_n));
end $$;

revoke all on function public.set_service_requirements(uuid, text[]) from public, anon, authenticated;
grant execute on function public.set_service_requirements(uuid, text[]) to authenticated;

commit;
