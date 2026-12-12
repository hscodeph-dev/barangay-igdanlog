-- ============================================================================
-- Phase 16.2.2 - CMS database foundation (additive)
--
-- WHAT THIS DOES
--   1. Adds creator / reviewer / timestamp columns where they are missing.
--   2. Adds activity_logs.details (the 16.1 CMS already tries to write it).
--   3. Adds content history, approval records and notifications tables.
--   4. Adds scoped, permission-checked functions that are the ONLY write path
--      for CMS content: cms_save, cms_transition (no direct table writes).
--   5. Adds read policies so staff can see drafts they are allowed to see.
--   6. Lets Contact Inquiries be read and managed by authorized staff.
--   7. Adds Storage buckets and upload policies, and widens the file-path
--      rules so uploaded files (served from /media/...) are accepted.
--
-- WHAT IT DOES NOT DO
--   * It does not drop tables, delete rows or rename anything.
--   * It does not remove the existing two-person publishing rule.
--
-- ROLLBACK: see 202612130001_cms_foundation_rollback.sql
-- ============================================================================
begin;

-- ----------------------------------------------------------------------------
-- 1. Ownership and review columns (nullable, so existing rows are untouched)
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  -- Tables that use the full review workflow
  foreach t in array array[
    'events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements',
    'population_statistics','service_forms','sk_information'
  ] loop
    execute format($f$alter table public.%I
      add column if not exists created_by uuid references public.profiles(id) on delete set null,
      add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
      add column if not exists reviewed_at timestamptz,
      add column if not exists rejection_reason text$f$, t);
  end loop;

  -- updated_at for every table the CMS can edit
  foreach t in array array[
    'announcements','news','events','services','projects','programs','gallery_albums',
    'gallery_photos','gallery_videos','barangay_information','officials','facilities',
    'achievements','population_statistics','service_forms','sk_information','sk_content',
    'homepage_sections','homepage_items','faqs','emergency_contacts','contact_information'
  ] loop
    execute format('alter table public.%I add column if not exists updated_at timestamptz not null default now()', t);
  end loop;

  -- sk_content already has created_by / reviewed_*; add what is missing
  alter table public.sk_content add column if not exists rejection_reason text;
end $$;

-- Two-person rule for the tables that did not have it yet.
-- NOT VALID: existing rows are not re-checked, new and changed rows are.
do $$
declare t text;
begin
  foreach t in array array[
    'events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements',
    'population_statistics','service_forms','sk_information'
  ] loop
    if not exists (select 1 from pg_constraint where conname = t || '_two_person_chk') then
      execute format($f$alter table public.%I add constraint %I check (
        publication_status not in ('approved','published')
        or (reviewed_by is not null and reviewed_at is not null and reviewed_by is distinct from created_by)
      ) not valid$f$, t, t || '_two_person_chk');
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Audit log details
-- ----------------------------------------------------------------------------
alter table public.activity_logs add column if not exists details jsonb not null default '{}'::jsonb;
create index if not exists activity_logs_created_idx on public.activity_logs(created_at desc);

-- ----------------------------------------------------------------------------
-- 3. History, approvals, notifications
-- ----------------------------------------------------------------------------
create table if not exists public.cms_versions(
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  record_id uuid not null,
  version_no integer not null check (version_no >= 1),
  change_type text not null,
  snapshot jsonb not null,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (table_name, record_id, version_no)
);
create table if not exists public.content_approvals(
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  record_id uuid not null,
  action text not null check (action in ('submit','approve','publish','reject','archive','revert','delete')),
  actor_id uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default now()
);
create table if not exists public.notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists cms_versions_record_idx on public.cms_versions(table_name, record_id, version_no desc);
create index if not exists content_approvals_record_idx on public.content_approvals(table_name, record_id, created_at desc);
create index if not exists notifications_user_idx on public.notifications(user_id, created_at desc);

alter table public.cms_versions enable row level security;
alter table public.content_approvals enable row level security;
alter table public.notifications enable row level security;
revoke all on public.cms_versions, public.content_approvals, public.notifications from anon, authenticated;
grant select on public.cms_versions, public.content_approvals, public.notifications to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Module configuration (explicit allow-list: nothing outside this list can be written)
--    flow: review  = draft > pending_review > approved > published (two-person rule)
--          simple  = draft > published > archived (Super Admin / website management)
--          catalog = plain lookup lists, no publication status
-- ----------------------------------------------------------------------------
create or replace function public.cms_cfg(p_table text) returns jsonb
language sql immutable set search_path = '' as $$
  select to_jsonb(c) from (values
    ('announcements','barangay','Announcements','review',true,true,true),
    ('news','barangay','News & Updates','review',true,true,true),
    ('events','barangay','Events','review',true,true,false),
    ('services','barangay',null,'review',false,false,false),
    ('projects','barangay',null,'review',true,false,true),
    ('programs','barangay',null,'review',true,false,true),
    ('gallery_albums','barangay',null,'review',false,false,false),
    ('gallery_photos','barangay','Photo Management','review',true,false,true),
    ('gallery_videos','barangay','Video Management','review',true,false,true),
    ('barangay_information','barangay',null,'review',false,false,false),
    ('officials','barangay',null,'review',false,false,false),
    ('facilities','barangay',null,'review',false,false,false),
    ('achievements','barangay',null,'review',false,false,false),
    ('population_statistics','barangay',null,'review',false,false,false),
    ('service_forms','barangay',null,'review',false,false,false),
    ('sk_content','sk',null,'review',true,true,true),
    ('sk_information','sk',null,'review',false,false,false),
    ('homepage_sections','website',null,'simple',false,false,false),
    ('homepage_items','website',null,'simple',false,false,false),
    ('faqs','website',null,'simple',false,false,false),
    ('emergency_contacts','website',null,'simple',false,false,false),
    ('contact_information','website',null,'simple',false,false,false),
    ('announcement_categories','barangay',null,'catalog',false,false,false),
    ('news_categories','barangay',null,'catalog',false,false,false),
    ('event_categories','barangay',null,'catalog',false,false,false),
    ('program_categories','barangay',null,'catalog',false,false,false),
    ('gallery_categories','barangay',null,'catalog',false,false,false),
    ('service_categories','barangay',null,'catalog',false,false,false)
  ) as c(tbl, scope, module, flow, official_ok, has_slug_unused, editor_unused)
  where c.tbl = p_table
$$;
-- Note: column 5 (official_ok) says whether the *_official roles may draft in this table.
-- Columns 6 and 7 are reserved and unused.

create or replace function public.cms_is_singleton(p_table text) returns boolean
language sql immutable set search_path = '' as $$
  select p_table in ('contact_information','sk_information')
$$;

-- ----------------------------------------------------------------------------
-- 5. Authorization helper
--    level: 'draft' | 'approve' | 'publish'
-- ----------------------------------------------------------------------------
create or replace function public.cms_can(p_table text, p_level text, p_group text default null)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  cfg jsonb := public.cms_cfg(p_table);
  v_scope text;
  v_flow text;
  v_user uuid := auth.uid();
  v_role text;
  v_code text;
  v_module text;
begin
  if cfg is null or v_user is null then return false; end if;
  v_scope := cfg->>'scope';
  v_flow := cfg->>'flow';
  v_module := cfg->>'module';

  -- SK officials are a separate scope inside the officials table.
  if p_table = 'officials' and p_group = 'sk' then v_scope := 'sk'; end if;

  -- Super Admin etc.: permission codes already require an active account (and MFA for Super Admin).
  if v_scope = 'website' then
    return public.has_permission('website.manage');
  end if;

  -- catalog lists need approval-level rights in the scope
  if v_flow = 'catalog' and p_level = 'draft' then p_level := 'approve'; end if;

  v_code := v_scope || '.' || p_level;
  if not public.has_permission(v_code) then return false; end if;

  select r.name into v_role
  from public.user_roles ur join public.roles r on r.id = ur.role_id
  where ur.user_id = v_user limit 1;

  -- Officials: only the tables flagged official_ok
  if v_role in ('barangay_official','sk_official') and (cfg->>'official_ok')::boolean is not true then
    return false;
  end if;
  -- sk_official may only touch SK tables; barangay_official only barangay tables
  if v_role = 'sk_official' and v_scope <> 'sk' then return false; end if;
  if v_role = 'barangay_official' and v_scope <> 'barangay' then return false; end if;

  -- Content Editors: only modules assigned to them
  if v_role = 'content_editor' then
    if v_module is null then return false; end if;
    if not exists (select 1 from public.dashboard_module_assignments a
                   where a.user_id = v_user and a.module_key = v_module) then
      return false;
    end if;
  end if;

  return true;
end $$;

-- Can the current user see this (possibly draft) row?
create or replace function public.cms_can_read(p_table text, p_creator uuid, p_group text default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.cms_can(p_table, 'approve', p_group)
      or (public.cms_can(p_table, 'draft', p_group) and p_creator is not null and p_creator = auth.uid())
$$;

-- ----------------------------------------------------------------------------
-- 6. Small internal helpers
-- ----------------------------------------------------------------------------
create or replace function public.cms_slugify(p_text text) returns text
language sql immutable set search_path = '' as $$
  select coalesce(nullif(left(trim(both '-' from regexp_replace(lower(coalesce(p_text,'')), '[^a-z0-9]+', '-', 'g')), 60), ''), 'item')
$$;

create or replace function public.cms_log(p_action text, p_target uuid, p_details jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.activity_logs(actor_id, action, target_id, details)
  values (auth.uid(), p_action, p_target, coalesce(p_details, '{}'::jsonb))
$$;
revoke all on function public.cms_log(text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.cms_snapshot(p_table text, p_id uuid, p_change text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_snap jsonb; v_next int;
begin
  if public.cms_is_singleton(p_table) then
    execute format('select to_jsonb(t) from public.%I t limit 1', p_table) into v_snap;
  else
    execute format('select to_jsonb(t) from public.%I t where id = $1', p_table) using p_id into v_snap;
  end if;
  if v_snap is null then return; end if;
  select coalesce(max(version_no), 0) + 1 into v_next
    from public.cms_versions where table_name = p_table and record_id = p_id;
  insert into public.cms_versions(table_name, record_id, version_no, change_type, snapshot, changed_by)
  values (p_table, p_id, v_next, p_change, v_snap, auth.uid());
end $$;
revoke all on function public.cms_snapshot(text, uuid, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. cms_save: create or update a draft
-- ----------------------------------------------------------------------------
-- Rules enforced here (not in the browser):
--   * table must be in the allow-list; only editable columns may be sent
--   * creator, reviewer, status and timestamps cannot be set by the caller
--   * review flow: only draft/rejected rows are editable; drafters edit only their own rows
--   * blank optional text is stored as the column default instead of NULL
--   * every *_path value must be a safe /images, /documents or /media path
--   * slug is generated once, from the title, and never changes
create or replace function public.cms_save(p_table text, p_id uuid, p_data jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  cfg jsonb := public.cms_cfg(p_table);
  v_flow text;
  v_actor uuid := auth.uid();
  v_single boolean := public.cms_is_singleton(p_table);
  v_row jsonb;
  v_group text;
  v_is_new boolean;
  v_id uuid;
  v_key text;
  v_val jsonb;
  v_txt text;
  v_cols text[] := '{}';
  v_set text[] := '{}';
  v_editable text[];
  v_notnull text[];
  v_has_slug boolean;
  v_has_status boolean;
  v_has_creator boolean;
  v_has_updated boolean;
  v_payload jsonb := '{}'::jsonb;
  v_sql text;
  c_single_id constant uuid := '00000000-0000-0000-0000-000000000001';
begin
  if cfg is null then raise exception 'Unknown content module'; end if;
  if v_actor is null then raise exception 'Not authenticated'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Invalid data'; end if;
  if pg_column_size(p_data) > 400000 then raise exception 'Submitted data is too large'; end if;
  v_flow := cfg->>'flow';

  -- column facts
  select array_agg(column_name::text order by ordinal_position) filter (where
           column_name not in ('id','created_by','reviewed_by','reviewed_at','rejection_reason',
                               'publication_status','created_at','updated_at','slug')),
         array_agg(column_name::text) filter (where is_nullable = 'NO' and column_name <> 'id'),
         bool_or(column_name = 'slug'), bool_or(column_name = 'publication_status'),
         bool_or(column_name = 'created_by'), bool_or(column_name = 'updated_at')
    into v_editable, v_notnull, v_has_slug, v_has_status, v_has_creator, v_has_updated
  from information_schema.columns
  where table_schema = 'public' and table_name = p_table;

  -- load the existing row (update) or decide this is an insert
  if v_single then
    execute format('select to_jsonb(t) from public.%I t limit 1 for update', p_table) into v_row;
    v_is_new := v_row is null;
    v_id := c_single_id;
  elsif p_id is null then
    v_is_new := true;
  else
    execute format('select to_jsonb(t) from public.%I t where id = $1 for update', p_table) using p_id into v_row;
    if v_row is null then raise exception 'Record not found'; end if;
    v_is_new := false;
    v_id := p_id;
  end if;

  -- officials belong to the barangay or SK scope by group_name
  if p_table = 'officials' then
    v_group := coalesce(p_data->>'group_name', v_row->>'group_name');
    if not v_is_new and p_data ? 'group_name' and p_data->>'group_name' is distinct from v_row->>'group_name' then
      raise exception 'The group of an official cannot be changed';
    end if;
  end if;

  -- authorization
  if v_flow = 'catalog' then
    if not public.cms_can(p_table, 'approve', v_group) then raise exception 'Not authorized'; end if;
  elsif not public.cms_can(p_table, 'draft', v_group) then
    raise exception 'Not authorized';
  end if;

  if not v_is_new and v_flow = 'review' then
    if v_row->>'publication_status' not in ('draft','rejected') then
      raise exception 'Only draft or rejected content can be edited. Return it to draft first.';
    end if;
    if not public.cms_can(p_table, 'approve', v_group)
       and (v_row->>'created_by') is distinct from v_actor::text then
      raise exception 'You can only edit content you created';
    end if;
  end if;

  -- validate and collect submitted fields
  for v_key, v_val in select * from jsonb_each(p_data) loop
    if not (v_key = any(coalesce(v_editable, '{}'))) then
      raise exception 'Field "%" cannot be set', v_key;
    end if;
    if jsonb_typeof(v_val) = 'string' then
      v_txt := p_data->>v_key;
      if length(v_txt) > 100000 then raise exception 'Field "%" is too long', v_key; end if;
      if v_key like '%\_path' and v_txt <> '' and
         (v_txt !~ '^/(images|documents|media)/[a-zA-Z0-9_./-]+$' or position('..' in v_txt) > 0) then
        raise exception 'Invalid file path in "%"', v_key;
      end if;
    end if;
    v_payload := v_payload || jsonb_build_object(v_key, v_val);
  end loop;

  if v_is_new and v_has_slug then
    v_payload := v_payload || jsonb_build_object(
      'slug', public.cms_slugify(coalesce(p_data->>'title', p_data->>'name', 'item'))
              || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  end if;

  -- build column lists
  for v_key, v_val in select * from jsonb_each(v_payload) loop
    if jsonb_typeof(v_val) = 'null' or (jsonb_typeof(v_val) = 'string' and p_data->>v_key = ''
                                          and v_key = any(coalesce(v_notnull, '{}'))
                                          and v_key <> 'slug') then
      -- blank value for a required-with-default column: use the default
      if v_key = any(coalesce(v_notnull, '{}')) then
        if not v_is_new then v_set := v_set || format('%I = default', v_key); end if;
        continue;
      end if;
      if not v_is_new then v_set := v_set || format('%I = null', v_key); end if;
      continue;
    end if;
    v_cols := v_cols || v_key;
    if not v_is_new then v_set := v_set || format('%I = r.%I', v_key, v_key); end if;
  end loop;

  if v_is_new then
    v_sql := format('insert into public.%I (%s%s%s) select %s%s%s from jsonb_populate_record(null::public.%I, $1) r returning %s',
      p_table,
      coalesce((select string_agg(format('%I', x), ', ') from unnest(v_cols) x), ''),
      case when v_has_creator then (case when cardinality(v_cols) > 0 then ', ' else '' end) || 'created_by' else '' end,
      case when v_has_status then (case when cardinality(v_cols) > 0 or v_has_creator then ', ' else '' end) || 'publication_status' else '' end,
      coalesce((select string_agg(format('r.%I', x), ', ') from unnest(v_cols) x), ''),
      case when v_has_creator then (case when cardinality(v_cols) > 0 then ', ' else '' end) || quote_literal(v_actor::text) || '::uuid' else '' end,
      case when v_has_status then (case when cardinality(v_cols) > 0 or v_has_creator then ', ' else '' end) || '''draft''' else '' end,
      p_table,
      case when v_single then quote_literal(c_single_id::text) || '::uuid' else 'id' end);
    if cardinality(v_cols) = 0 and not v_has_creator and not v_has_status then
      v_sql := format('insert into public.%I default values returning %s', p_table,
                      case when v_single then quote_literal(c_single_id::text) || '::uuid' else 'id' end);
    end if;
    if v_single then
      execute v_sql using v_payload;
      v_id := c_single_id;
    else
      execute v_sql using v_payload into v_id;
    end if;
  else
    if v_has_updated then v_set := v_set || 'updated_at = now()'::text; end if;
    if v_flow = 'review' then
      v_set := v_set || $s$publication_status = case when t.publication_status = 'rejected' then 'draft' else t.publication_status end$s$::text;
    end if;
    if cardinality(v_set) > 0 then
      v_sql := format('update public.%I t set %s from jsonb_populate_record(null::public.%I, $1) r where %s',
        p_table, array_to_string(v_set, ', '), p_table,
        case when v_single then 'true' else 't.id = $2' end);
      if v_single then execute v_sql using v_payload; else execute v_sql using v_payload, v_id; end if;
    end if;
  end if;

  perform public.cms_snapshot(p_table, v_id, case when v_is_new then 'create' else 'update' end);
  perform public.cms_log(case when v_is_new then 'cms.create' else 'cms.update' end, v_id,
                         jsonb_build_object('table', p_table));
  return v_id;
end $$;

-- ----------------------------------------------------------------------------
-- 8. cms_transition: submit / approve / publish / reject / archive / revert / delete
-- ----------------------------------------------------------------------------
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
      if v_creator is not distinct from v_actor then
        raise exception 'Self-approval is not allowed. A different reviewer must approve this content.';
      end if;
      v_new := 'approved';
      v_set := array['publication_status = ''approved''', 'reviewed_by = ' || quote_literal(v_actor::text) || '::uuid', 'reviewed_at = now()'];

    when 'publish' then
      if not (v_can_approve and v_can_publish) then raise exception 'Not authorized'; end if;
      if v_status not in ('approved','pending_review') then raise exception 'Only approved content can be published'; end if;
      if v_creator is not distinct from v_actor then
        raise exception 'Self-approval is not allowed. A different reviewer must approve this content.';
      end if;
      v_new := 'published';
      v_set := array['publication_status = ''published''',
                     'reviewed_by = coalesce(reviewed_by, ' || quote_literal(v_actor::text) || '::uuid)',
                     'reviewed_at = coalesce(reviewed_at, now())'];
      if v_status = 'approved' and (v_row->>'reviewed_by') = v_actor::text and v_creator is not distinct from v_actor then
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

-- ----------------------------------------------------------------------------
-- 9. Function privileges
-- ----------------------------------------------------------------------------
revoke all on function public.cms_cfg(text), public.cms_is_singleton(text), public.cms_slugify(text),
  public.cms_can(text, text, text), public.cms_can_read(text, uuid, text),
  public.cms_save(text, uuid, jsonb), public.cms_transition(text, uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.cms_cfg(text), public.cms_is_singleton(text), public.cms_slugify(text),
  public.cms_can(text, text, text), public.cms_can_read(text, uuid, text),
  public.cms_save(text, uuid, jsonb), public.cms_transition(text, uuid, text, text)
  to authenticated;

-- ----------------------------------------------------------------------------
-- 10. Read policies: staff may read drafts they are allowed to see
-- ----------------------------------------------------------------------------
do $$
declare t text; cfg jsonb; has_creator boolean; has_group boolean;
begin
  foreach t in array array[
    'announcements','news','events','services','projects','programs','gallery_albums','gallery_photos',
    'gallery_videos','barangay_information','officials','facilities','achievements','population_statistics',
    'service_forms','sk_content','sk_information','homepage_sections','homepage_items','faqs',
    'emergency_contacts','contact_information'
  ] loop
    select bool_or(column_name = 'created_by'), bool_or(column_name = 'group_name')
      into has_creator, has_group
    from information_schema.columns where table_schema = 'public' and table_name = t;
    execute format('drop policy if exists %I on public.%I', t || '_staff_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.cms_can_read(%L, %s, %s))',
      t || '_staff_read', t, t,
      case when has_creator then 'created_by' else 'null::uuid' end,
      case when has_group then 'group_name' else 'null::text' end);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- History, approvals and notifications
drop policy if exists cms_versions_staff_read on public.cms_versions;
create policy cms_versions_staff_read on public.cms_versions for select to authenticated
  using (public.cms_can(table_name, 'approve') or changed_by = (select auth.uid()));
drop policy if exists content_approvals_staff_read on public.content_approvals;
create policy content_approvals_staff_read on public.content_approvals for select to authenticated
  using (public.cms_can(table_name, 'approve') or actor_id = (select auth.uid()));
drop policy if exists notifications_own_read on public.notifications;
create policy notifications_own_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids))
$$;
revoke all on function public.mark_notifications_read(uuid[]) from public, anon, authenticated;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ----------------------------------------------------------------------------
-- 11. Contact inquiries: authorized staff can read and manage them
-- ----------------------------------------------------------------------------
grant select on public.contact_inquiries to authenticated;
drop policy if exists contact_inquiries_staff_read on public.contact_inquiries;
create policy contact_inquiries_staff_read on public.contact_inquiries for select to authenticated
  using (public.has_permission('inquiries.read'));

create or replace function public.set_inquiry_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('inquiries.read') then raise exception 'Not authorized'; end if;
  if p_status not in ('new','in_progress','resolved','archived') then raise exception 'Invalid status'; end if;
  update public.contact_inquiries set status = p_status where id = p_id;
  if not found then raise exception 'Inquiry not found'; end if;
  perform public.cms_log('inquiry.status', p_id, jsonb_build_object('status', p_status));
end $$;

create or replace function public.delete_inquiry(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_permission('inquiries.read') then raise exception 'Not authorized'; end if;
  delete from public.contact_inquiries where id = p_id and status = 'archived';
  if not found then raise exception 'Only archived inquiries can be deleted'; end if;
  perform public.cms_log('inquiry.delete', p_id, '{}'::jsonb);
end $$;
revoke all on function public.set_inquiry_status(uuid, text), public.delete_inquiry(uuid) from public, anon, authenticated;
grant execute on function public.set_inquiry_status(uuid, text), public.delete_inquiry(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 12. File paths: also accept uploaded files served from /media/...
-- ----------------------------------------------------------------------------
do $$
declare r record; c text;
begin
  for r in select * from (values
      ('gallery_albums','cover_path','img'),('gallery_photos','image_path','img'),
      ('gallery_videos','thumbnail_path','img'),('service_forms','file_path','doc')
  ) as x(tbl, col, kind) loop
    for c in select con.conname from pg_constraint con
             join pg_class rel on rel.oid = con.conrelid
             join pg_namespace ns on ns.oid = rel.relnamespace
             where ns.nspname = 'public' and rel.relname = r.tbl and con.contype = 'c'
               and pg_get_constraintdef(con.oid) ilike '%' || r.col || '%'
               and (pg_get_constraintdef(con.oid) ilike '%/images/%' or pg_get_constraintdef(con.oid) ilike '%/documents/%')
    loop
      execute format('alter table public.%I drop constraint %I', r.tbl, c);
    end loop;
    execute format('alter table public.%I drop constraint if exists %I', r.tbl, r.tbl || '_' || r.col || '_path_chk');
    if r.kind = 'img' then
      execute format($f$alter table public.%I add constraint %I check (%I is null or (%I ~ '^/(images|media/public-images)/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in %I) = 0))$f$,
        r.tbl, r.tbl || '_' || r.col || '_path_chk', r.col, r.col, r.col);
    else
      execute format($f$alter table public.%I add constraint %I check (%I ~ '^/(documents|media/public-documents)/[a-zA-Z0-9_./-]+[.]pdf$' and position('..' in %I) = 0)$f$,
        r.tbl, r.tbl || '_' || r.col || '_path_chk', r.col, r.col);
    end if;
  end loop;
end $$;

-- Gallery videos: only YouTube and Facebook (existing rows are not re-checked)
alter table public.gallery_videos drop constraint if exists gallery_videos_host_chk;
alter table public.gallery_videos add constraint gallery_videos_host_chk check (
  video_url ~* '^https://(www[.]|m[.])?(youtube[.]com|facebook[.]com)/' or video_url ~* '^https://(youtu[.]be|fb[.]watch)/'
) not valid;

-- ----------------------------------------------------------------------------
-- 13. Storage buckets and policies
--     public-images / public-documents: public read, staff upload
--     private-documents (already exists): staff only, read through signed URLs
--     Uploads must use generated names: YYYY/MM/<uuid>.<ext>
-- ----------------------------------------------------------------------------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('public-images', 'public-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('public-documents', 'public-documents', true, 10485760, array['application/pdf'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.can_upload(p_bucket text, p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_bucket in ('public-images','public-documents','private-documents')
     and p_name ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp|pdf)$'
     and (
       (p_bucket = 'public-images' and p_name ~ '[.](jpg|jpeg|png|webp)$')
       or (p_bucket in ('public-documents','private-documents') and p_name ~ '[.]pdf$')
     )
     and (public.has_permission('barangay.draft') or public.has_permission('sk.draft') or public.has_permission('website.manage'))
$$;
create or replace function public.can_delete_upload(p_bucket text, p_owner text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_bucket in ('public-images','public-documents','private-documents')
     and (public.has_permission('barangay.approve') or public.has_permission('sk.approve') or public.has_permission('website.manage')
          or (p_owner is not null and p_owner = (select auth.uid())::text))
$$;
revoke all on function public.can_upload(text, text), public.can_delete_upload(text, text) from public, anon, authenticated;
grant execute on function public.can_upload(text, text), public.can_delete_upload(text, text) to authenticated;

drop policy if exists cms_storage_insert on storage.objects;
create policy cms_storage_insert on storage.objects for insert to authenticated
  with check (public.can_upload(bucket_id, name));
drop policy if exists cms_storage_delete on storage.objects;
create policy cms_storage_delete on storage.objects for delete to authenticated
  using (public.can_delete_upload(bucket_id, owner_id));
drop policy if exists cms_storage_private_read on storage.objects;
create policy cms_storage_private_read on storage.objects for select to authenticated
  using (bucket_id = 'private-documents'
         and (public.has_permission('barangay.approve') or public.has_permission('website.manage')));

commit;
