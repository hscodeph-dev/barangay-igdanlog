-- Rollback for 202612170001_services_cms.sql
begin;
drop function if exists public.set_service_requirements(uuid, text[]);
drop policy if exists service_requirements_staff_read on public.service_requirements;
commit;
