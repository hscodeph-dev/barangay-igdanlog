-- Phase 15 read-only dashboard foundation. Apply after Phase 14. No invented analytics.
begin;
create table public.dashboard_module_assignments(user_id uuid not null references public.profiles(id) on delete cascade,module_key text not null check(module_key in ('Announcements','News & Updates','Events','Photo Management','Video Management')),assigned_at timestamptz not null default now(),primary key(user_id,module_key));
alter table public.dashboard_module_assignments enable row level security;
revoke all on public.dashboard_module_assignments from anon,authenticated;
grant select on public.dashboard_module_assignments to authenticated;
create policy dashboard_assignments_self on public.dashboard_module_assignments for select to authenticated using(user_id=(select auth.uid()) or public.is_super_admin((select auth.uid())));
-- Role grants and assignments must be managed by reviewed trusted admin workflows, not direct browser mutations.
commit;
