-- ============================================================================
-- Phase 16.2.13 - Admin notifications, Super Admin accounts, Super Admin self-approval (additive)
--
-- 1. Super Admins may approve and publish their OWN content. Regular admins still need a
--    different reviewer. The two-person database rule is updated the same way.
-- 2. Notifications for admins: new registrations, awaiting approval, approvals, role changes,
--    new Super Admins, deletions. Stored in notifications (per person; read/unread).
-- 3. admin_finish_new_account(): sets role and status for an account created by an admin
--    (called by the server after the invitation is sent). Super Admins only.
-- 4. Activity log entries for approve / reject / suspend / reactivate / create / role / delete.
--
-- ROLLBACK: 202612250001_admin_notifications_superadmin_rollback.sql
-- ============================================================================
begin;

-- ---------------------------------------------------------------- 1. notify helper
create or replace function public.admin_notify(p_kind text, p_title text, p_body text, p_link text, p_roles text[], p_exclude uuid default null, p_exclude2 uuid default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, kind, title, body, link)
  select distinct pr.id, p_kind, p_title, left(coalesce(p_body, ''), 500), p_link
  from public.profiles pr
  join public.user_roles ur on ur.user_id = pr.id
  join public.roles r on r.id = ur.role_id
  where pr.account_status = 'active' and r.name = any (p_roles)
    and pr.id is distinct from p_exclude
    and pr.id is distinct from p_exclude2
$$;
revoke all on function public.admin_notify(text, text, text, text, text[], uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- 2. registration notifications
create or replace function public.notify_new_registration()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- accounts created by an admin are announced by the admin action, not here
  if exists (select 1 from auth.users u where u.id = new.id and u.raw_user_meta_data->>'created_by_admin' = 'true') then
    return new;
  end if;
  if new.account_status = 'pending' then
    perform public.admin_notify('account.registered', 'New user registered',
      coalesce(nullif(new.full_name, ''), 'A new person') || ' created an account.',
      '/admin/dashboard/users-and-roles?status=pending', array['super_admin']::text[], new.id);
    perform public.admin_notify('account.awaiting_approval', 'Account awaiting approval',
      coalesce(nullif(new.full_name, ''), 'A new account') || ' is waiting for approval.',
      '/admin/dashboard/pending-approvals', array['super_admin']::text[], new.id);
  end if;
  return new;
end $$;
drop trigger if exists profiles_notify_registration on public.profiles;
create trigger profiles_notify_registration after insert on public.profiles
  for each row execute function public.notify_new_registration();

-- ---------------------------------------------------------------- 3. approvals, roles, creation, deletion
create or replace function public.admin_review_account(p_user uuid, p_decision text, p_role text, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_name text;
  v_kind text;
  v_past text;
begin
  perform public.admin_assert_super();
  if p_decision in ('suspended','rejected') and public.admin_user_is_super(p_user) and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be suspended or rejected';
  end if;
  perform public.review_account(p_user, p_decision, p_role, p_reason);
  if p_decision = 'suspended' then
    perform public.admin_revoke_sessions_internal(p_user);
  end if;

  v_kind := case p_decision when 'approved' then 'approved' when 'rejected' then 'rejected' when 'suspended' then 'suspended' else 'reactivated' end;
  v_past := case v_kind when 'approved' then 'approved' when 'rejected' then 'rejected' when 'suspended' then 'suspended' else 'reactivated' end;
  select full_name into v_name from public.profiles where id = p_user;
  -- review_account() already writes the activity log entry for this decision.
  perform public.admin_notify('account.' || v_kind, 'Account ' || v_past,
    coalesce(nullif(v_name, ''), 'An account') || ' was ' || v_past || '.',
    '/admin/dashboard/users-and-roles?view=' || p_user, array['super_admin']::text[], v_actor, p_user);
  insert into public.notifications(user_id, kind, title, body, link)
    values (p_user, 'account.' || v_kind, 'Your account was ' || v_past, 'An administrator updated your account status.', null);
end $$;

create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_old text; v_rid uuid; v_name text;
begin
  perform public.admin_assert_super();
  if p_user = v_actor then raise exception 'You cannot change your own role'; end if;
  if p_role not in ('super_admin','barangay_admin','barangay_official','sk_admin','sk_official','content_editor') then raise exception 'Invalid role'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Record not found'; end if;
  if public.admin_user_is_super(p_user) and p_role <> 'super_admin' and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be demoted';
  end if;
  select r.name into v_old from public.user_roles ur join public.roles r on r.id = ur.role_id where ur.user_id = p_user limit 1;
  select id into v_rid from public.roles where name = p_role;
  delete from public.user_roles where user_id = p_user;
  insert into public.user_roles(user_id, role_id) values (p_user, v_rid);
  if v_old is distinct from p_role then
    delete from public.dashboard_module_assignments where user_id = p_user and p_role <> 'content_editor';
  end if;
  select full_name into v_name from public.profiles where id = p_user;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (v_actor, 'account.role', p_user, jsonb_build_object('from', v_old, 'to', p_role));
  perform public.admin_notify('account.role_changed', 'Role changed',
    coalesce(nullif(v_name, ''), 'An account') || ' now has the role ' || p_role || '.',
    '/admin/dashboard/users-and-roles?view=' || p_user, array['super_admin']::text[], v_actor, p_user);
  insert into public.notifications(user_id, kind, title, body, link)
    values (p_user, 'account.role_changed', 'Your role was changed', 'Your access now follows your new role.', null);
end $$;

-- Sets the role and status of an account that an admin has just invited. Super Admins only.
create or replace function public.admin_finish_new_account(p_user uuid, p_role text, p_full_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := auth.uid(); v_rid uuid; v_name text := btrim(coalesce(p_full_name, ''));
begin
  perform public.admin_assert_super();
  if p_role not in ('super_admin','barangay_admin','barangay_official','sk_admin','sk_official','content_editor') then raise exception 'Invalid role'; end if;
  if length(v_name) < 2 or length(v_name) > 120 then raise exception 'Full name must be 2 to 120 characters'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Record not found'; end if;
  select id into v_rid from public.roles where name = p_role;
  delete from public.user_roles where user_id = p_user;
  insert into public.user_roles(user_id, role_id) values (p_user, v_rid);
  update public.profiles set account_status = 'active', full_name = v_name where id = p_user;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (v_actor, case when p_role = 'super_admin' then 'account.super_created' else 'account.created' end, p_user, jsonb_build_object('role', p_role));
  if p_role = 'super_admin' then
    perform public.admin_notify('account.super_created', 'New Super Admin account', v_name || ' was made a Super Admin.',
      '/admin/dashboard/users-and-roles?view=' || p_user, array['super_admin']::text[], v_actor);
  else
    perform public.admin_notify('account.created', 'New account created', v_name || ' was added with the role ' || p_role || '.',
      '/admin/dashboard/users-and-roles?view=' || p_user, array['super_admin']::text[], v_actor);
  end if;
end $$;
revoke all on function public.admin_finish_new_account(uuid, text, text) from public, anon;
grant execute on function public.admin_finish_new_account(uuid, text, text) to authenticated;

create or replace function public.admin_assert_can_delete(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform public.admin_assert_super();
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Record not found'; end if;
  if public.admin_user_is_super(p_user) and public.admin_active_super_count(p_user) = 0 then
    raise exception 'The last active Super Admin cannot be deleted';
  end if;
  select full_name into v_name from public.profiles where id = p_user;
  insert into public.activity_logs(actor_id, action, target_id, details)
    values (auth.uid(), 'account.delete', p_user, '{}'::jsonb);
  perform public.admin_notify('account.deleted', 'Account deleted', coalesce(nullif(v_name, ''), 'An account') || ' was deleted.',
    null, array['super_admin']::text[], auth.uid());
end $$;

-- ---------------------------------------------------------------- 4. Super Admin self-approval (publishing)
create or replace function public.cms_transition(p_table text, p_id uuid, p_action text, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb := public.cms_cfg(p_table);
  v_flow text;
  v_scope text;
  v_actor uuid := auth.uid();
  v_single boolean := public.cms_is_singleton(p_table);
  v_row jsonb;
  v_status text;
  v_creator uuid;
  v_group text;
  v_can_approve boolean;
  v_can_publish boolean;
  v_new text;
  v_has_publish_at boolean;
  v_has_review boolean;
  v_has_reason boolean;
  v_has_updated boolean;
  v_set text[] := '{}';
  v_notify text;
  c_single_id constant uuid := '00000000-0000-0000-0000-000000000001';
  v_id uuid := p_id;
begin
  if cfg is null then raise exception 'Unknown content module'; end if;
  if v_actor is null then raise exception 'Not authenticated'; end if;
  if p_action not in ('submit','approve','publish','reject','archive','revert','delete') then
    raise exception 'Unknown action';
  end if;
  v_flow := cfg->>'flow';
  v_scope := cfg->>'scope';
  if v_flow = 'catalog' and p_action <> 'delete' then raise exception 'This module has no publication workflow'; end if;

  if v_single then
    v_id := c_single_id;
    execute format('select to_jsonb(t) from public.%I t limit 1 for update', p_table) into v_row;
  else
    if p_id is null then raise exception 'Record required'; end if;
    execute format('select to_jsonb(t) from public.%I t where id = $1 for update', p_table) using p_id into v_row;
  end if;
  if v_row is null then raise exception 'Record not found'; end if;

  v_status := v_row->>'publication_status';
  v_group := v_row->>'group_name';
  begin v_creator := nullif(v_row->>'created_by', '')::uuid; exception when others then v_creator := null; end;
  v_scope := case when p_table = 'officials' and v_group = 'sk' then 'sk' else v_scope end;

  v_can_approve := public.cms_can(p_table, 'approve', v_group);
  v_can_publish := public.cms_can(p_table, 'publish', v_group);

  select bool_or(column_name = 'publish_at'),
         bool_or(column_name = 'reviewed_by'),
         bool_or(column_name = 'rejection_reason'),
         bool_or(column_name = 'updated_at')
    into v_has_publish_at, v_has_review, v_has_reason, v_has_updated
  from information_schema.columns where table_schema = 'public' and table_name = p_table;

  -- ---------------- catalog tables: delete only
  if v_flow = 'catalog' then
    if not v_can_approve then raise exception 'Not authorized'; end if;
    if v_single then raise exception 'Not supported'; end if;
    execute format('delete from public.%I where id = $1', p_table) using v_id;
    insert into public.content_approvals(table_name, record_id, action, actor_id, reason)
      values (p_table, v_id, 'delete', v_actor, p_reason);
    perform public.cms_log('cms.delete', v_id, jsonb_build_object('table', p_table));
    return;
  end if;

  -- ---------------- simple flow (website management)
  if v_flow = 'simple' then
    if not v_can_approve then raise exception 'Not authorized'; end if;
    case p_action
      when 'publish' then
        if v_status not in ('draft','archived') then raise exception 'Only draft or archived content can be published'; end if;
        v_new := 'published';
      when 'revert' then
        if v_status = 'draft' then raise exception 'Already a draft'; end if;
        v_new := 'draft';
      when 'archive' then
        if v_status = 'archived' then raise exception 'Already archived'; end if;
        v_new := 'archived';
      when 'delete' then
        if v_single then raise exception 'This record cannot be deleted'; end if;
        if v_status = 'published' then raise exception 'Unpublish or archive before deleting'; end if;
        execute format('delete from public.%I where id = $1', p_table) using v_id;
        insert into public.content_approvals(table_name, record_id, action, actor_id, reason)
          values (p_table, v_id, 'delete', v_actor, p_reason);
        perform public.cms_log('cms.delete', v_id, jsonb_build_object('table', p_table));
        return;
      else raise exception 'Action not available for this module';
    end case;
    v_set := array[format('publication_status = %L', v_new)];
    if v_has_updated then v_set := v_set || 'updated_at = now()'::text; end if;
    if v_single then
      execute format('update public.%I set %s', p_table, array_to_string(v_set, ', '));
    else
      execute format('update public.%I set %s where id = $1', p_table, array_to_string(v_set, ', ')) using v_id;
    end if;
    insert into public.content_approvals(table_name, record_id, action, actor_id, reason)
      values (p_table, v_id, p_action, v_actor, p_reason);
    perform public.cms_snapshot(p_table, v_id, p_action);
    perform public.cms_log('cms.' || p_action, v_id, jsonb_build_object('table', p_table));
    return;
  end if;

  -- ---------------- review flow
  case p_action
    when 'submit' then
      if not (public.cms_can(p_table, 'draft', v_group) and (v_can_approve or v_creator = v_actor)) then
        raise exception 'Not authorized';
      end if;
      if v_status not in ('draft','rejected') then raise exception 'Only drafts can be submitted'; end if;
      v_new := 'pending_review';
      v_set := array['publication_status = ''pending_review''', 'rejection_reason = null'];

    when 'approve' then
      if not v_can_approve then raise exception 'Not authorized'; end if;
      if v_status <> 'pending_review' then raise exception 'Only content pending review can be approved'; end if;
      if v_creator is not distinct from v_actor and not public.admin_user_is_super(v_actor) then
        raise exception 'Self-approval is not allowed. A different reviewer must approve this content.';
      end if;
      v_new := 'approved';
      v_set := array['publication_status = ''approved''', 'reviewed_by = ' || quote_literal(v_actor::text) || '::uuid', 'reviewed_at = now()'];

    when 'publish' then
      if not (v_can_approve and v_can_publish) then raise exception 'Not authorized'; end if;
      if v_status not in ('approved','pending_review') then raise exception 'Only approved content can be published'; end if;
      if v_creator is not distinct from v_actor and not public.admin_user_is_super(v_actor) then
        raise exception 'Self-approval is not allowed. A different reviewer must approve this content.';
      end if;
      v_new := 'published';
      v_set := array['publication_status = ''published''',
                     'reviewed_by = coalesce(reviewed_by, ' || quote_literal(v_actor::text) || '::uuid)',
                     'reviewed_at = coalesce(reviewed_at, now())'];
      if v_status = 'approved' and (v_row->>'reviewed_by') = v_actor::text and v_creator is not distinct from v_actor and not public.admin_user_is_super(v_actor) then
        raise exception 'Self-approval is not allowed';
      end if;
      -- announcements and news are visible to the public only when publish_at is set and not in the future
      if v_has_publish_at then v_set := v_set || 'publish_at = coalesce(publish_at, now())'::text; end if;

    when 'reject' then
      if not v_can_approve then raise exception 'Not authorized'; end if;
      if v_status <> 'pending_review' then raise exception 'Only content pending review can be rejected'; end if;
      if length(trim(coalesce(p_reason, ''))) < 3 then raise exception 'A rejection reason is required'; end if;
      v_new := 'rejected';
      v_set := array['publication_status = ''rejected''', 'rejection_reason = ' || quote_literal(left(trim(p_reason), 2000)),
                     'reviewed_by = ' || quote_literal(v_actor::text) || '::uuid', 'reviewed_at = now()'];

    when 'archive' then
      if not (v_can_approve or (v_creator = v_actor and v_status in ('draft','rejected') and public.cms_can(p_table, 'draft', v_group))) then
        raise exception 'Not authorized';
      end if;
      if v_status = 'archived' then raise exception 'Already archived'; end if;
      v_new := 'archived';
      v_set := array['publication_status = ''archived'''];

    when 'revert' then
      if not v_can_approve then raise exception 'Not authorized'; end if;
      if v_status = 'draft' then raise exception 'Already a draft'; end if;
      v_new := 'draft';
      v_set := array['publication_status = ''draft''', 'reviewed_by = null', 'reviewed_at = null'];

    when 'delete' then
      if not (v_can_approve or (v_creator = v_actor and public.cms_can(p_table, 'draft', v_group))) then
        raise exception 'Not authorized';
      end if;
      if v_status not in ('draft','rejected','archived') then raise exception 'Archive content before deleting it'; end if;
      execute format('delete from public.%I where id = $1', p_table) using v_id;
      insert into public.content_approvals(table_name, record_id, action, actor_id, reason)
        values (p_table, v_id, 'delete', v_actor, p_reason);
      perform public.cms_log('cms.delete', v_id, jsonb_build_object('table', p_table));
      return;
  end case;

  if v_has_updated then v_set := v_set || 'updated_at = now()'::text; end if;
  execute format('update public.%I set %s where id = $1', p_table, array_to_string(v_set, ', ')) using v_id;

  insert into public.content_approvals(table_name, record_id, action, actor_id, reason)
    values (p_table, v_id, p_action, v_actor, p_reason);
  perform public.cms_snapshot(p_table, v_id, p_action);
  perform public.cms_log('cms.' || p_action, v_id, jsonb_build_object('table', p_table, 'status', v_new));

  -- notifications
  if p_action = 'submit' then
    insert into public.notifications(user_id, kind, title, body, link)
    select distinct ur.user_id, 'content.submitted', 'Content awaiting review',
           'New content was submitted in ' || p_table || '.', '/admin/cms/' || p_table
    from public.user_roles ur
    join public.profiles pr on pr.id = ur.user_id and pr.account_status = 'active'
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.id = rp.permission_id
    where p.code = v_scope || '.approve' and ur.user_id <> v_actor;
  elsif p_action in ('approve','publish','reject') and v_creator is not null and v_creator <> v_actor then
    insert into public.notifications(user_id, kind, title, body, link)
    values (v_creator, 'content.' || p_action,
            case p_action when 'reject' then 'Content returned for changes'
                          when 'approve' then 'Content approved' else 'Content published' end,
            case when p_action = 'reject' then left(trim(p_reason), 500) else 'Your content in ' || p_table || ' was ' || v_new || '.' end,
            '/admin/cms/' || p_table);
  end if;
end $$;


-- Two-person rule: the reviewer must differ from the creator, EXCEPT when the reviewer is a Super Admin.
do $$
declare c record; t text;
begin
  for c in select con.conname, rel.relname from pg_constraint con
           join pg_class rel on rel.oid = con.conrelid
           join pg_namespace ns on ns.oid = rel.relnamespace
           where ns.nspname = 'public' and con.contype = 'c'
             and pg_get_constraintdef(con.oid) ilike '%reviewed_by%' and pg_get_constraintdef(con.oid) ilike '%created_by%' loop
    execute format('alter table public.%I drop constraint %I', c.relname, c.conname);
  end loop;
  foreach t in array array['announcements','news','events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements','population_statistics','service_forms',
    'sk_content','sk_information','tournaments'] loop
    execute format($f$alter table public.%I drop constraint if exists %I$f$, t, t || '_two_person_super_chk');
    execute format($f$alter table public.%I add constraint %I check (
      publication_status not in ('approved','published')
      or (reviewed_by is not null and reviewed_at is not null
          and (reviewed_by is distinct from created_by or public.admin_user_is_super(reviewed_by)))
    ) not valid$f$, t, t || '_two_person_super_chk');
  end loop;
end $$;

commit;
