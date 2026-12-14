-- Rollback for 202612180001_projects_programs_cms.sql (the created_by column is kept: it is harmless)
begin;
drop function if exists public.save_project_update(uuid, uuid, text, text, integer);
drop function if exists public.delete_project_update(uuid);
drop policy if exists project_updates_staff_read on public.project_updates;
commit;
