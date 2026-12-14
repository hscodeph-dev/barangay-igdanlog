-- Rollback for 202612280001_activity_logs_admin.sql (the audit table is kept: it is a protected record)
begin;
drop policy if exists clear_audit_super_read on public.activity_clear_audit;
drop function if exists public.admin_can_read_clear_audit();
drop function if exists public.admin_clear_activity(timestamptz, timestamptz, text);
drop function if exists public.admin_activity_export(timestamptz, timestamptz);
drop function if exists public.admin_activity_list(timestamptz, timestamptz, integer, integer);
commit;
