-- Rollback for 202612250001 (restores the Phase 16.2.10 behaviour for the functions below).
begin;
drop trigger if exists profiles_notify_registration on public.profiles;
drop function if exists public.notify_new_registration();
drop function if exists public.admin_finish_new_account(uuid, text, text);
drop function if exists public.admin_notify(text, text, text, text, text[], uuid);
commit;
-- The publishing and two-person functions are restored by re-running 202612130001_cms_foundation.sql
-- for cms_transition and 202612230001_user_management.sql for the account functions.
