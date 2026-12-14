-- ============================================================================
-- Phase 16.2.16 - Activity logs: date filter, export and controlled clearing (additive)
--
-- Super Admin only, signed in with MFA (admin_assert_super). Date ranges are on the stored timestamps;
-- the application sends the end of a range as the start of the NEXT day (Manila time), so the chosen
-- end date is included in full.
-- Clearing: a date range needs the word CLEAR; clearing everything needs CLEAR ALL. Every clear is
-- recorded in activity_clear_audit, which only the Super Admin can read and nothing can delete.
-- Direct deletes from activity_logs remain blocked; clearing goes only through admin_clear_activity().
--
-- ROLLBACK: 202612280001_activity_logs_admin_rollback.sql
-- ============================================================================
begin;

create table if not exists public.activity_clear_audit(
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  scope text not null check (scope in ('range','all')),
  range_start timestamptz,
  range_end timestamptz,
  deleted_count integer not null check (deleted_count >= 0),
  created_at timestamptz not null default now()
);
alter table public.activity_clear_audit enable row level security;
-- Helper for the policy: the policy runs as the signed-in user, so it needs an executable check.
create or replace function public.admin_can_read_clear_audit()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.admin_user_is_super(auth.uid())
$$;
revoke all on function public.admin_can_read_clear_audit() from public, anon;
grant execute on function public.admin_can_read_clear_audit() to authenticated;

drop policy if exists clear_audit_super_read on public.activity_clear_audit;
create policy clear_audit_super_read on public.activity_clear_audit for select to authenticated
  using (public.admin_can_read_clear_audit());
grant select on public.activity_clear_audit to authenticated;

create or replace function public.admin_activity_list(p_from timestamptz, p_to timestamptz, p_offset integer, p_limit integer)
returns table(id uuid, created_at timestamptz, actor_name text, actor_role text, action text, target_id uuid, target_name text, details jsonb, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  return query
  select l.id, l.created_at, coalesce(ap.full_name, '')::text, ar.name::text, l.action, l.target_id,
         coalesce(tp.full_name, '')::text, l.details, count(*) over ()
  from public.activity_logs l
  left join public.profiles ap on ap.id = l.actor_id
  left join public.profiles tp on tp.id = l.target_id
  left join lateral (select ro.name from public.user_roles ur join public.roles ro on ro.id = ur.role_id
                     where ur.user_id = l.actor_id limit 1) ar on true
  where (p_from is null or l.created_at >= p_from) and (p_to is null or l.created_at < p_to)
  order by l.created_at desc, l.id
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 25), 1), 100);
end $$;

-- Export: the same rows as the list, capped at 5000 (the application refuses larger exports).
create or replace function public.admin_activity_export(p_from timestamptz, p_to timestamptz)
returns table(created_at timestamptz, actor_name text, actor_role text, action text, target_name text, details text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  return query
  select l.created_at, coalesce(ap.full_name, '')::text, ar.name::text, l.action,
         coalesce(tp.full_name, '')::text, coalesce(l.details::text, '')
  from public.activity_logs l
  left join public.profiles ap on ap.id = l.actor_id
  left join public.profiles tp on tp.id = l.target_id
  left join lateral (select ro.name from public.user_roles ur join public.roles ro on ro.id = ur.role_id
                     where ur.user_id = l.actor_id limit 1) ar on true
  where (p_from is null or l.created_at >= p_from) and (p_to is null or l.created_at < p_to)
  order by l.created_at desc, l.id
  limit 5001;
end $$;

create or replace function public.admin_clear_activity(p_from timestamptz, p_to timestamptz, p_confirm text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  n integer;
  v_all boolean := p_from is null and p_to is null;
begin
  perform public.admin_assert_super();
  if v_all then
    if coalesce(p_confirm, '') <> 'CLEAR ALL' then raise exception 'Type CLEAR ALL to clear all activity logs'; end if;
  else
    if coalesce(p_confirm, '') <> 'CLEAR' then raise exception 'Type CLEAR to confirm clearing the selected dates'; end if;
    if p_from is not null and p_to is not null and p_to <= p_from then raise exception 'The end must be after the start'; end if;
  end if;

  delete from public.activity_logs l
    where (p_from is null or l.created_at >= p_from) and (p_to is null or l.created_at < p_to);
  get diagnostics n = row_count;

  insert into public.activity_clear_audit(actor_id, scope, range_start, range_end, deleted_count)
    values (auth.uid(), case when v_all then 'all' else 'range' end, p_from, p_to, n);
  return n;
end $$;

revoke all on function public.admin_activity_list(timestamptz, timestamptz, integer, integer),
  public.admin_activity_export(timestamptz, timestamptz), public.admin_clear_activity(timestamptz, timestamptz, text) from public, anon;
grant execute on function public.admin_activity_list(timestamptz, timestamptz, integer, integer),
  public.admin_activity_export(timestamptz, timestamptz), public.admin_clear_activity(timestamptz, timestamptz, text) to authenticated;

commit;
