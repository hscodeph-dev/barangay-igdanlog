-- PHASE 16.2.6: Quick access cards (add, edit, icon, destination, order, show or hide, delete).
-- The whole card list is one draft and one published version, so a publish changes all cards together.
-- ROLLBACK: 202612320001_quick_access_cms_rollback.sql

begin;

create table if not exists public.homepage_quick_access_drafts (
  section_key text primary key default 'quick_access' check (section_key = 'quick_access'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_quick_access_revisions (
  id uuid primary key default gen_random_uuid(),
  section_key text not null default 'quick_access' check (section_key = 'quick_access'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);

create index if not exists homepage_quick_access_revisions_idx on public.homepage_quick_access_revisions(section_key, published_at desc);

alter table public.homepage_quick_access_drafts enable row level security;
alter table public.homepage_quick_access_revisions enable row level security;
revoke all on public.homepage_quick_access_drafts, public.homepage_quick_access_revisions from anon, authenticated;
grant select on public.homepage_quick_access_drafts, public.homepage_quick_access_revisions to authenticated;

drop policy if exists quick_drafts_staff_read on public.homepage_quick_access_drafts;
create policy quick_drafts_staff_read on public.homepage_quick_access_drafts
  for select to authenticated using (public.has_permission('website.manage'));

drop policy if exists quick_revisions_staff_read on public.homepage_quick_access_revisions;
create policy quick_revisions_staff_read on public.homepage_quick_access_revisions
  for select to authenticated using (public.has_permission('website.manage'));

-- Managed sections change only through their publish functions, so the generic unpublish-on-edit trigger skips them.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key in ('hero', 'welcome', 'introduction', 'quick_access') then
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

create or replace function public.homepage_quick_access_validate(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  c jsonb;
  href text;
  icon text;
  n integer;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid quick access content.';
  end if;
  if jsonb_typeof(p->'visible') <> 'boolean' then
    raise exception 'Section visibility is missing.';
  end if;
  if jsonb_typeof(p->'cards') <> 'array' then
    raise exception 'Quick access cards are missing.';
  end if;

  n := jsonb_array_length(p->'cards');
  if n > 7 then
    raise exception 'You can show up to 7 quick access cards.';
  end if;
  if (p->>'visible')::boolean and n < 1 then
    raise exception 'A visible section needs at least one card.';
  end if;

  for c in select value from jsonb_array_elements(p->'cards') loop
    if jsonb_typeof(c) <> 'object' then
      raise exception 'Each quick access card must be an object.';
    end if;
    if char_length(coalesce(c->>'title', '')) not between 1 and 60 then
      raise exception 'Card titles must be 1 to 60 characters.';
    end if;
    if char_length(coalesce(c->>'description', '')) > 160 then
      raise exception 'Card descriptions must be 160 characters or fewer.';
    end if;
    href := coalesce(c->>'href', '');
    if href !~ '^/[a-zA-Z0-9/_#?=&.-]{0,199}$' or position('//' in href) > 0 or position('..' in href) > 0 then
      raise exception 'Card destinations must be internal page links such as /services.';
    end if;
    icon := coalesce(c->>'icon', '');
    if icon not in ('services','calendar','megaphone','projects','youth','gallery','emergency','home','info','contact','news','people') then
      raise exception 'Choose an icon from the list.';
    end if;
    if jsonb_typeof(c->'visible') <> 'boolean' then
      raise exception 'Card visibility is missing.';
    end if;
  end loop;
end $$;

create or replace function public.homepage_quick_access_save_draft(p_content jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();
  perform public.homepage_quick_access_validate(p_content);
  insert into public.homepage_quick_access_drafts(section_key, content, updated_by, updated_at)
  values ('quick_access', p_content, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.cms_log('homepage.quick_access.draft', null, '{}'::jsonb);
  return v_now;
end $$;

create or replace function public.homepage_quick_access_publish()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_quick_access_drafts where section_key = 'quick_access';
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_quick_access_validate(d);

  insert into public.homepage_quick_access_revisions(section_key, content, published_by, published_at)
  select 'quick_access',
         jsonb_build_object('visible', enabled, 'cards', coalesce(settings->'cards', '[]'::jsonb)),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = 'quick_access';

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values ('quick_access', 'Quick access links', '', jsonb_build_object('cards', d->'cards'),
          (d->>'visible')::boolean, 1, 'published', v_now)
  on conflict (section_key) do update set
    settings = excluded.settings, enabled = excluded.enabled,
    publication_status = 'published', updated_at = v_now;

  delete from public.homepage_quick_access_drafts where section_key = 'quick_access';
  perform public.cms_log('homepage.quick_access.publish', null, '{}'::jsonb);
  return v_now;
end $$;

create or replace function public.homepage_quick_access_restore_draft(p_revision uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into c from public.homepage_quick_access_revisions where id = p_revision;
  if c is null then
    raise exception 'That earlier version was not found.';
  end if;
  perform public.homepage_quick_access_validate(c);

  insert into public.homepage_quick_access_drafts(section_key, content, updated_by, updated_at)
  values ('quick_access', c, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

  perform public.cms_log('homepage.quick_access.restore_draft', null, jsonb_build_object('revision', p_revision));
  return v_now;
end $$;

revoke all on function public.homepage_quick_access_validate(jsonb) from public, anon, authenticated;
revoke all on function public.homepage_quick_access_save_draft(jsonb) from public, anon;
revoke all on function public.homepage_quick_access_publish() from public, anon;
revoke all on function public.homepage_quick_access_restore_draft(uuid) from public, anon;
grant execute on function public.homepage_quick_access_save_draft(jsonb) to authenticated;
grant execute on function public.homepage_quick_access_publish() to authenticated;
grant execute on function public.homepage_quick_access_restore_draft(uuid) to authenticated;

commit;
