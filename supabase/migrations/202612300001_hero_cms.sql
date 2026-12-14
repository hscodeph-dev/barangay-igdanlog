-- PHASE 16.2.4: Homepage hero CMS
-- Adds a private hero draft, published-revision history, and server-checked save/publish/restore functions.
-- Public visitors never read the draft table. Drafts reach the public homepage only through homepage_hero_publish().
-- ROLLBACK: 202612300001_hero_cms_rollback.sql

begin;

alter table public.homepage_sections add column if not exists subtitle text not null default '' check (char_length(subtitle) <= 200);
alter table public.homepage_sections add column if not exists settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object');

create table if not exists public.homepage_hero_drafts (
  section_key text primary key default 'hero' check (section_key = 'hero'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_revisions (
  id uuid primary key default gen_random_uuid(),
  section_key text not null default 'hero' check (section_key = 'hero'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);

create index if not exists homepage_revisions_hero_idx on public.homepage_revisions(section_key, published_at desc);

alter table public.homepage_hero_drafts enable row level security;
alter table public.homepage_revisions enable row level security;
revoke all on public.homepage_hero_drafts, public.homepage_revisions from anon, authenticated;
grant select on public.homepage_hero_drafts, public.homepage_revisions to authenticated;

drop policy if exists hero_drafts_staff_read on public.homepage_hero_drafts;
create policy hero_drafts_staff_read on public.homepage_hero_drafts
  for select to authenticated using (public.has_permission('website.manage'));

drop policy if exists hero_revisions_staff_read on public.homepage_revisions;
create policy hero_revisions_staff_read on public.homepage_revisions
  for select to authenticated using (public.has_permission('website.manage'));

-- The hero row is changed only by homepage_hero_publish(). The generic unpublish-on-edit trigger must not
-- move the live hero back to draft when that function writes it.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key = 'hero' then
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

create or replace function public.homepage_hero_check_staff()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in to continue.';
  end if;
  if not public.has_permission('website.manage') then
    raise exception 'Your account is not allowed to change the homepage.';
  end if;
  if coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
    raise exception 'Multi-factor authentication is required.';
  end if;
end $$;

create or replace function public.homepage_hero_validate(p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  s jsonb;
  img text;
  which text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid hero content.';
  end if;
  if char_length(coalesce(p->>'title', '')) not between 1 and 120 then
    raise exception 'The heading must be 1 to 120 characters.';
  end if;
  if char_length(coalesce(p->>'subtitle', '')) > 200 then
    raise exception 'The subtitle must be 200 characters or fewer.';
  end if;
  if char_length(coalesce(p->>'body', '')) > 600 then
    raise exception 'The description must be 600 characters or fewer.';
  end if;

  img := nullif(p->>'image_path', '');
  if img is not null then
    if img !~ '^[0-9]{4}/[0-9]{2}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|jpeg|png|webp)$' then
      raise exception 'Invalid image reference.';
    end if;
    if not exists (select 1 from storage.objects where bucket_id = 'public-images' and name = img) then
      raise exception 'The image has not been uploaded.';
    end if;
  end if;

  s := p->'settings';
  if s is null or jsonb_typeof(s) <> 'object' then
    raise exception 'Button and layout settings are missing.';
  end if;
  if coalesce(s->>'image_position', '') not in ('center','top','bottom') then
    raise exception 'Invalid image position.';
  end if;
  if coalesce(s->>'overlay', '') not in ('light','medium','strong') then
    raise exception 'Invalid image overlay.';
  end if;

  foreach which in array array['primary','secondary'] loop
    if jsonb_typeof(s->which) <> 'object' then
      raise exception 'Button settings are missing.';
    end if;
    if char_length(coalesce(s->which->>'label', '')) not between 1 and 40 then
      raise exception 'Button labels must be 1 to 40 characters.';
    end if;
    if coalesce(s->which->>'href', '') !~ '^/[a-zA-Z0-9/_#?=&.-]{0,199}$'
       or position('//' in (s->which->>'href')) > 0
       or position('..' in (s->which->>'href')) > 0 then
      raise exception 'Button destinations must be internal page links such as /services.';
    end if;
    if jsonb_typeof(s->which->'visible') <> 'boolean' then
      raise exception 'Button visibility is missing.';
    end if;
  end loop;
end $$;

create or replace function public.homepage_hero_save_draft(p_content jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();
  perform public.homepage_hero_validate(p_content);
  insert into public.homepage_hero_drafts(section_key, content, updated_by, updated_at)
  values ('hero', p_content, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.cms_log('homepage.hero.draft', null, jsonb_build_object('section', 'hero'));
  return v_now;
end $$;

create or replace function public.homepage_hero_publish()
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_hero_drafts where section_key = 'hero';
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_hero_validate(d);

  -- Keep the currently published hero so it can be restored later.
  insert into public.homepage_revisions(section_key, content, published_by, published_at)
  select 'hero',
         jsonb_build_object('title', title, 'subtitle', subtitle, 'body', body,
                            'image_path', image_path, 'settings', settings),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = 'hero';

  insert into public.homepage_sections(section_key, title, subtitle, body, image_path, settings,
                                       enabled, display_order, publication_status, updated_at)
  values ('hero', d->>'title', coalesce(d->>'subtitle', ''), coalesce(d->>'body', ''),
          nullif(d->>'image_path', ''), coalesce(d->'settings', '{}'::jsonb),
          true, 0, 'published', v_now)
  on conflict (section_key) do update set
    title = excluded.title, subtitle = excluded.subtitle, body = excluded.body,
    image_path = excluded.image_path, settings = excluded.settings,
    enabled = true, publication_status = 'published', updated_at = v_now;

  delete from public.homepage_hero_drafts where section_key = 'hero';
  perform public.cms_log('homepage.hero.publish', null, jsonb_build_object('section', 'hero'));
  return v_now;
end $$;

create or replace function public.homepage_hero_restore_draft(p_revision uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into c from public.homepage_revisions where id = p_revision and section_key = 'hero';
  if c is null then
    raise exception 'That earlier version was not found.';
  end if;
  perform public.homepage_hero_validate(c);

  insert into public.homepage_hero_drafts(section_key, content, updated_by, updated_at)
  values ('hero', c, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

  perform public.cms_log('homepage.hero.restore_draft', null, jsonb_build_object('revision', p_revision));
  return v_now;
end $$;

revoke all on function public.homepage_hero_check_staff() from public, anon, authenticated;
revoke all on function public.homepage_hero_validate(jsonb) from public, anon, authenticated;
revoke all on function public.homepage_hero_save_draft(jsonb) from public, anon;
revoke all on function public.homepage_hero_publish() from public, anon;
revoke all on function public.homepage_hero_restore_draft(uuid) from public, anon;
grant execute on function public.homepage_hero_save_draft(jsonb) to authenticated;
grant execute on function public.homepage_hero_publish() to authenticated;
grant execute on function public.homepage_hero_restore_draft(uuid) to authenticated;

commit;
