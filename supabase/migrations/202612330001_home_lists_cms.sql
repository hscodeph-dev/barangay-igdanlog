-- PHASE 16.2.7: Dynamic homepage lists. Each list selects items from the existing published content tables.
-- Nothing is copied. A draft holds the selected items and their featured flags; publishing checks that every selected item is still published.
-- ROLLBACK: 202612330001_home_lists_cms_rollback.sql

begin;

create table if not exists public.homepage_list_drafts (
  section_key text primary key check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_list_revisions (
  id uuid primary key default gen_random_uuid(),
  section_key text not null check (section_key in ('announcements','news','events','tournaments','projects','programs','gallery')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);

create index if not exists homepage_list_revisions_idx on public.homepage_list_revisions(section_key, published_at desc);

alter table public.homepage_list_drafts enable row level security;
alter table public.homepage_list_revisions enable row level security;
revoke all on public.homepage_list_drafts, public.homepage_list_revisions from anon, authenticated;
grant select on public.homepage_list_drafts, public.homepage_list_revisions to authenticated;

drop policy if exists list_drafts_staff_read on public.homepage_list_drafts;
create policy list_drafts_staff_read on public.homepage_list_drafts
  for select to authenticated using (public.has_permission('website.manage'));

drop policy if exists list_revisions_staff_read on public.homepage_list_revisions;
create policy list_revisions_staff_read on public.homepage_list_revisions
  for select to authenticated using (public.has_permission('website.manage'));

-- Managed sections change only through their publish functions, so the generic unpublish-on-edit trigger skips them.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key in ('hero','welcome','introduction','quick_access','announcements','news','events','tournaments','projects','programs','gallery') then
    return new;
  end if;
  if old.publication_status = 'published' and new.publication_status = 'published'
     and (to_jsonb(new) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
         is distinct from
         (to_jsonb(old) - array['publication_status','enabled','display_order','updated_at','created_at','id'])
  then
    new.publication_status := 'draft';
  end if;
  return new;
end $$;

create or replace function public.homepage_list_table(p_section text)
returns text language sql immutable set search_path = '' as $$
  select case p_section
    when 'announcements' then 'announcements'
    when 'news' then 'news'
    when 'events' then 'events'
    when 'tournaments' then 'tournaments'
    when 'projects' then 'projects'
    when 'programs' then 'programs'
    when 'gallery' then 'gallery_photos'
  end
$$;

create or replace function public.homepage_list_cap(p_section text)
returns integer language sql immutable set search_path = '' as $$
  select case p_section
    when 'announcements' then 3
    when 'news' then 3
    when 'events' then 4
    when 'tournaments' then 3
    when 'projects' then 3
    when 'programs' then 4
    when 'gallery' then 6
  end
$$;

create or replace function public.homepage_list_validate(p_section text, p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  it jsonb;
  v_id text;
  ids text[] := '{}';
  cap integer;
begin
  if p_section not in ('announcements','news','events','tournaments','projects','programs','gallery') then
    raise exception 'Unknown homepage list.';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid list content.';
  end if;
  if jsonb_typeof(p->'visible') <> 'boolean' then
    raise exception 'Section visibility is missing.';
  end if;
  if jsonb_typeof(p->'items') <> 'array' then
    raise exception 'List items are missing.';
  end if;

  cap := public.homepage_list_cap(p_section);
  if jsonb_array_length(p->'items') > cap then
    raise exception 'This list can show up to % items.', cap;
  end if;

  for it in select value from jsonb_array_elements(p->'items') loop
    if jsonb_typeof(it) <> 'object' then
      raise exception 'Each list item must be an object.';
    end if;
    if coalesce(it->>'source', '') <> public.homepage_list_table(p_section) then
      raise exception 'That item does not belong in this list.';
    end if;
    v_id := coalesce(it->>'id', '');
    if v_id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Choose items from the list.';
    end if;
    if v_id = any(ids) then
      raise exception 'Each item can appear only once in a list.';
    end if;
    ids := ids || v_id;
    if jsonb_typeof(it->'featured') <> 'boolean' then
      raise exception 'Featured setting is missing.';
    end if;
  end loop;
end $$;

-- Every selected item must still be published (and, for news and announcements, due to appear).
create or replace function public.homepage_list_check_published(p_section text, p jsonb)
returns void language plpgsql stable security definer set search_path = '' as $$
declare
  it jsonb;
  tbl text := public.homepage_list_table(p_section);
  extra text := case when p_section in ('announcements','news') then ' and publish_at is not null and publish_at <= now()' else '' end;
  ok boolean;
begin
  for it in select value from jsonb_array_elements(p->'items') loop
    execute format('select exists (select 1 from public.%I where id = %L and publication_status = %L%s)',
                   tbl, it->>'id', 'published', extra)
      into ok;
    if not ok then
      raise exception 'One of the selected items is no longer published. Remove it and try again.';
    end if;
  end loop;
end $$;

create or replace function public.homepage_list_save_draft(p_section text, p_content jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();
  perform public.homepage_list_validate(p_section, p_content);
  perform public.homepage_list_check_published(p_section, p_content);
  insert into public.homepage_list_drafts(section_key, content, updated_by, updated_at)
  values (p_section, p_content, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.cms_log('homepage.list.draft', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

create or replace function public.homepage_list_publish(p_section text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_list_drafts where section_key = p_section;
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_list_validate(p_section, d);
  perform public.homepage_list_check_published(p_section, d);

  insert into public.homepage_list_revisions(section_key, content, published_by, published_at)
  select p_section,
         jsonb_build_object('visible', enabled, 'items', coalesce(settings->'items', '[]'::jsonb)),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = p_section;

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values (
    p_section,
    case p_section
      when 'announcements' then 'Latest Announcements'
      when 'news' then 'Latest News & Updates'
      when 'events' then 'Upcoming Events'
      when 'tournaments' then 'Featured Tournaments'
      when 'projects' then 'Featured Barangay Projects'
      when 'programs' then 'Community Programs'
      else 'Photo Highlights'
    end,
    '', jsonb_build_object('items', d->'items'), (d->>'visible')::boolean, 0, 'published', v_now)
  on conflict (section_key) do update set
    settings = excluded.settings, enabled = excluded.enabled,
    publication_status = 'published', updated_at = v_now;

  delete from public.homepage_list_drafts where section_key = p_section;
  perform public.cms_log('homepage.list.publish', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

create or replace function public.homepage_list_restore_draft(p_revision uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  s text;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content, section_key into c, s from public.homepage_list_revisions where id = p_revision;
  if c is null then
    raise exception 'That earlier version was not found.';
  end if;
  perform public.homepage_list_validate(s, c);

  insert into public.homepage_list_drafts(section_key, content, updated_by, updated_at)
  values (s, c, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

  perform public.cms_log('homepage.list.restore_draft', null, jsonb_build_object('revision', p_revision));
  return v_now;
end $$;

revoke all on function public.homepage_list_table(text) from public, anon, authenticated;
revoke all on function public.homepage_list_cap(text) from public, anon, authenticated;
revoke all on function public.homepage_list_validate(text, jsonb) from public, anon, authenticated;
revoke all on function public.homepage_list_check_published(text, jsonb) from public, anon, authenticated;
revoke all on function public.homepage_list_save_draft(text, jsonb) from public, anon;
revoke all on function public.homepage_list_publish(text) from public, anon;
revoke all on function public.homepage_list_restore_draft(uuid) from public, anon;
grant execute on function public.homepage_list_save_draft(text, jsonb) to authenticated;
grant execute on function public.homepage_list_publish(text) to authenticated;
grant execute on function public.homepage_list_restore_draft(uuid) to authenticated;

commit;
