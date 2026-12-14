-- ============================================================================
-- Phase 16.2.10 - Super Admin user management (additive)
--
-- Every function here checks that the caller is an active Super Admin who has completed MFA
-- (aal2), and that the caller is not acting on their own account where that would lock them out.
-- Account approval, rejection, suspension and reactivation reuse the existing review_account().
-- Guards added on top of it:
--   * the last active Super Admin cannot be suspended, rejected or demoted
--   * suspending an account also ends its sessions
--   * role changes are logged; content editors' module assignments follow their role
--
-- Not here: creating and deleting login accounts and sending password resets. Those need the
-- service-role key and run on the server (see the app code), after the checks in this file.
--
-- ROLLBACK: 202612230001_user_management_rollback.sql
-- ============================================================================
begin;

create or replace function public.admin_assert_super()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_super_admin(auth.uid()) or (auth.jwt()->>'aal') is distinct from 'aal2' then
    raise exception 'Not authorized';
  end if;
end $$;

create or replace function public.admin_active_super_count(p_excluding uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer
  from public.profiles pr
  join public.user_roles ur on ur.user_id = pr.id
  join public.roles r on r.id = ur.role_id
  where r.name = 'super_admin' and pr.account_status = 'active'
    and pr.id <> coalesce(p_excluding, '00000000-0000-0000-0000-000000000000'::uuid)
$$;

create or replace function public.admin_user_is_super(p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                 where ur.user_id = p_user and r.name = 'super_admin')
$$;

create or replace function public.admin_revoke_sessions_internal(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from auth.refresh_tokens where user_id = p_user::text;
  delete from auth.sessions where user_id = p_user;
$$;

-- Users with their status and role. Emails are shown to Super Admins only.
create or replace function public.admin_user_list(p_status text, p_role text, p_q text, p_offset integer, p_limit integer)
returns table(id uuid, full_name text, email text, account_status text, role_name text, email_confirmed boolean,
              created_at timestamptz, last_sign_in_at timestamptz, total bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_q text := nullif(btrim(coalesce(p_q, '')), '');
begin
  perform public.admin_assert_super();
  if p_status is not null and p_status not in ('pending','active','rejected','suspended') then raise exception 'Invalid status'; end if;
  if p_role is not null and p_role not in ('super_admin','barangay_admin','barangay_official','sk_admin','sk_official','content_editor') then
    raise exception 'Invalid role';
  end if;
  return query
  with base as (
    select pr.id, pr.full_name, u.email::text as email, pr.account_status, r.name as role_name,
           (u.email_confirmed_at is not null) as confirmed, pr.created_at, u.last_sign_in_at
    from public.profiles pr
    join auth.users u on u.id = pr.id
    left join lateral (
      select ro.name from public.user_roles ur join public.roles ro on ro.id = ur.role_id
      where ur.user_id = pr.id limit 1
    ) r on true
    where (p_status is null or pr.account_status = p_status)
      and (p_role is null or r.name = p_role)
      and (v_q is null or u.email ilike '%' || replace(replace(v_q, '\', '\\'), '%', '\%') || '%'
           or pr.full_name ilike '%' || replace(replace(v_q, '\', '\\'), '%', '\%') || '%')
  )
  select b.id, b.full_name, b.email, b.account_status, b.role_name, b.confirmed, b.created_at, b.last_sign_in_at,
         count(*) over ()
  from base b
  order by b.created_at desc
  offset greatest(coalesce(p_offset, 0), 0) limit least(greatest(coalesce(p_limit, 20), 1), 100);
end $$;

-- One account, for the detail screen.
create or replace function public.admin_user_detail(p_user uuid)
returns table(id uuid, full_name text, email text, account_status text, role_name text, email_confirmed boolean,
              created_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  return query
  select pr.id, pr.full_name, u.email::text, pr.account_status, r.name, (u.email_confirmed_at is not null),
         pr.created_at, u.last_sign_in_at
  from public.profiles pr
  join auth.users u on u.id = pr.id
  left join lateral (select ro.name from public.user_roles ur join public.roles ro on ro.id = ur.role_id
                     where ur.user_id = pr.id limit 1) r on true
  where pr.id = p_user;
end $$;

-- Approve, reject, suspend or reactivate (review_account), with the last-Super-Admin guard.
create or replace function public.admin_review_account(p_user uuid, p_decision text, p_role text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  if p_decision in ('suspended','rejected') and public.admin_user_is_super(p_user) and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be suspended or rejected';
  end if;
  perform public.review_account(p_user, p_decision, p_role, p_reason);
  if p_decision = 'suspended' then
    perform public.admin_revoke_sessions_internal(p_user);
  end if;
end $$;

-- Change the single role of an account (not Super Admin: that role is granted only by the bootstrap script).
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old text; v_rid uuid;
begin
  perform public.admin_assert_super();
  if p_user = v_actor then raise exception 'You cannot change your own role'; end if;
  if p_role not in ('barangay_admin','barangay_official','sk_admin','sk_official','content_editor') then raise exception 'Invalid role'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Record not found'; end if;
  if public.admin_user_is_super(p_user) and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be demoted';
  end if;
  select r.name into v_old from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = p_user limit 1;
  select id into v_rid from public.roles where name = p_role;
  delete from public.user_roles where user_id = p_user;
  insert into public.user_roles(user_id, role_id) values (p_user, v_rid);
  if v_old is distinct from p_role then
    delete from public.dashboard_module_assignments where user_id = p_user and p_role <> 'content_editor';
  end if;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (v_actor, 'account.role', p_user, jsonb_build_object('from', v_old, 'to', p_role));
end $$;

-- Which dashboard modules a Content Editor may use.
create or replace function public.admin_set_modules(p_user uuid, p_modules text[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); m text; v_wanted text[] := coalesce(p_modules, '{}'::text[]);
begin
  perform public.admin_assert_super();
  if not exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                 where ur.user_id = p_user and r.name = 'content_editor') then
    raise exception 'Module access applies to Content Editor accounts only';
  end if;
  foreach m in array v_wanted loop
    if m not in ('Announcements','News & Updates','Events','Photo Management','Video Management') then
      raise exception 'Unknown module';
    end if;
  end loop;
  delete from public.dashboard_module_assignments where user_id = p_user;
  insert into public.dashboard_module_assignments(user_id, module_key)
    select distinct p_user, x from unnest(v_wanted) as x;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (v_actor, 'account.modules', p_user, jsonb_build_object('count', cardinality(v_wanted)));
end $$;

-- Full name (contact details are not stored in profiles).
create or replace function public.admin_update_profile(p_user uuid, p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(coalesce(p_full_name, ''));
begin
  perform public.admin_assert_super();
  if length(v_name) < 2 or length(v_name) > 120 then raise exception 'Full name must be 2 to 120 characters'; end if;
  update public.profiles set full_name = v_name where id = p_user;
  if not found then raise exception 'Record not found'; end if;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (auth.uid(), 'account.profile', p_user, '{}'::jsonb);
end $$;

-- Immediately end every session of an account.
create or replace function public.admin_revoke_sessions(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  if p_user = auth.uid() then raise exception 'You cannot end your own sessions here'; end if;
  perform public.admin_revoke_sessions_internal(p_user);
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (auth.uid(), 'account.sessions_revoked', p_user, '{}'::jsonb);
end $$;

-- Called before the server deletes a login account. Logs the request; refuses the unsafe cases.
create or replace function public.admin_assert_can_delete(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.admin_assert_super();
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Record not found'; end if;
  if public.admin_user_is_super(p_user) and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be deleted';
  end if;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (auth.uid(), 'account.delete', p_user, '{}'::jsonb);
end $$;

revoke all on function public.admin_assert_super(), public.admin_active_super_count(uuid), public.admin_user_is_super(uuid),
  public.admin_revoke_sessions_internal(uuid), public.admin_user_list(text, text, text, integer, integer),
  public.admin_review_account(uuid, text, text, text), public.admin_set_role(uuid, text), public.admin_set_modules(uuid, text[]),
  public.admin_update_profile(uuid, text), public.admin_revoke_sessions(uuid), public.admin_assert_can_delete(uuid), public.admin_user_detail(uuid)
  from public, anon;
grant execute on function public.admin_assert_super(), public.admin_user_list(text, text, text, integer, integer),
  public.admin_review_account(uuid, text, text, text), public.admin_set_role(uuid, text), public.admin_set_modules(uuid, text[]),
  public.admin_update_profile(uuid, text), public.admin_revoke_sessions(uuid), public.admin_assert_can_delete(uuid), public.admin_user_detail(uuid)
  to authenticated;
revoke all on function public.admin_active_super_count(uuid), public.admin_user_is_super(uuid), public.admin_revoke_sessions_internal(uuid) from authenticated;

commit;
