-- ============================================================================
-- Phase 16.2.4 - Homepage sections and Barangay Information (additive)
--
-- 1. Editing a PUBLISHED homepage section or item moves it back to draft, so
--    unreviewed changes never go live. Changing only the order or the on/off
--    switch does not change the content, so it keeps the item published.
-- 2. homepage_move_section(): swaps the display order of a section with its
--    neighbour in one transaction, with a permission check inside the database.
--
-- ROLLBACK: 202612150001_homepage_about_cms_rollback.sql
-- ============================================================================
begin;

create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.publication_status = 'published' and new.publication_status = 'published'
     and (to_jsonb(new) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
         is distinct from
         (to_jsonb(old) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
  then
    new.publication_status := 'draft';
  end if;
  return new;
end $$;

drop trigger if exists homepage_sections_unpublish_on_edit on public.homepage_sections;
create trigger homepage_sections_unpublish_on_edit before update on public.homepage_sections
  for each row execute function public.homepage_unpublish_on_edit();

drop trigger if exists homepage_items_unpublish_on_edit on public.homepage_items;
create trigger homepage_items_unpublish_on_edit before update on public.homepage_items
  for each row execute function public.homepage_unpublish_on_edit();

create or replace function public.homepage_move_section(p_id uuid, p_direction text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me record;
  v_other record;
begin
  if not public.has_permission('website.manage') then raise exception 'Not authorized'; end if;
  if p_direction not in ('up','down') then raise exception 'Invalid direction'; end if;

  -- Renumber 10, 20, 30... first so that neighbours never share a number.
  with ordered as (
    select id, row_number() over (order by display_order, id) * 10 as n
    from public.homepage_sections
  )
  update public.homepage_sections h set display_order = o.n, updated_at = now()
  from ordered o where h.id = o.id;

  select id, display_order into v_me from public.homepage_sections where id = p_id;
  if not found then raise exception 'Record not found'; end if;

  if p_direction = 'up' then
    select id, display_order into v_other from public.homepage_sections
     where display_order < v_me.display_order order by display_order desc limit 1;
  else
    select id, display_order into v_other from public.homepage_sections
     where display_order > v_me.display_order order by display_order asc limit 1;
  end if;
  if not found then return; end if;

  update public.homepage_sections set display_order = v_other.display_order, updated_at = now() where id = v_me.id;
  update public.homepage_sections set display_order = v_me.display_order, updated_at = now() where id = v_other.id;
  perform public.cms_log('cms.reorder', p_id, jsonb_build_object('table', 'homepage_sections', 'direction', p_direction));
end $$;

revoke all on function public.homepage_move_section(uuid, text) from public, anon, authenticated;
grant execute on function public.homepage_move_section(uuid, text) to authenticated;

commit;
