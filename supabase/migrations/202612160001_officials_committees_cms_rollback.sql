-- Rollback for 202612160001_officials_committees_cms.sql
begin;
drop function if exists public.set_official_committees(uuid, uuid[]);
drop policy if exists committees_staff_read on public.committees;
alter table public.officials drop constraint if exists officials_position_chk;
alter table public.homepage_items drop constraint if exists homepage_items_destination_chk;
commit;
