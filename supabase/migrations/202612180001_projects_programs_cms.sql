-- ============================================================================
-- Phase 16.2.6 - Project updates (additive)
--
-- Project updates are a progress log shown on the public project page.
-- Decision: only barangay approvers (Barangay Admin, Super Admin) can post or remove
-- updates, and an update is published as soon as it is saved. Officials cannot post them.
-- The project itself still goes through the two-person review.
--
-- 1. save_project_update(): create or edit an update of a project.
-- 2. delete_project_update(): remove an update.
-- 3. Staff can read updates (drafts of the project are visible to staff who can see it).
--
-- ROLLBACK: 202612180001_projects_programs_cms_rollback.sql
-- ============================================================================
begin;

alter table public.project_updates add column if not exists created_by uuid references public.profiles(id) on delete set null;

drop policy if exists project_updates_staff_read on public.project_updates;
create policy project_updates_staff_read on public.project_updates for select to authenticated
  using (public.has_permission('barangay.draft') or public.has_permission('website.manage'));

create or replace function public.save_project_update(p_project uuid, p_id uuid, p_title text, p_body text, p_progress integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := coalesce(p_body, '');
  v_id uuid;
begin
  if v_actor is null then raise exception 'Not authenticated'; end if;
  if not public.cms_can('projects', 'approve', null) then raise exception 'Not authorized'; end if;
  if not exists (select 1 from public.projects where id = p_project) then raise exception 'Record not found'; end if;
  if length(v_title) < 1 or length(v_title) > 200 then raise exception 'Title must be 1 to 200 characters'; end if;
  if length(v_body) > 4000 then raise exception 'Text must be at most 4000 characters'; end if;
  if p_progress is not null and (p_progress < 0 or p_progress > 100) then
    raise exception 'progress_percent must be between 0 and 100';
  end if;

  if p_id is null then
    insert into public.project_updates(project_id, title, body, progress_percent, publication_status, created_by)
      values (p_project, v_title, v_body, p_progress, 'published', v_actor)
      returning id into v_id;
    perform public.cms_log('project_update.create', v_id, jsonb_build_object('table', 'project_updates'));
  else
    update public.project_updates set title = v_title, body = v_body, progress_percent = p_progress
      where id = p_id and project_id = p_project
      returning id into v_id;
    if v_id is null then raise exception 'Record not found'; end if;
    perform public.cms_log('project_update.update', v_id, jsonb_build_object('table', 'project_updates'));
  end if;
  return v_id;
end $$;

create or replace function public.delete_project_update(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not public.cms_can('projects', 'approve', null) then raise exception 'Not authorized'; end if;
  delete from public.project_updates where id = p_id;
  if not found then raise exception 'Record not found'; end if;
  perform public.cms_log('project_update.delete', p_id, jsonb_build_object('table', 'project_updates'));
end $$;

revoke all on function public.save_project_update(uuid, uuid, text, text, integer) from public, anon, authenticated;
revoke all on function public.delete_project_update(uuid) from public, anon, authenticated;
grant execute on function public.save_project_update(uuid, uuid, text, text, integer) to authenticated;
grant execute on function public.delete_project_update(uuid) to authenticated;

commit;
