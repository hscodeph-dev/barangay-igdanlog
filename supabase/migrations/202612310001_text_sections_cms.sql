-- PHASE 16.2.5: Welcome message and Barangay introduction (text and button only).
-- Same draft, publish and restore pattern as the hero. Image fields come later.
-- ROLLBACK: 202612310001_text_sections_cms_rollback.sql

begin;

create table if not exists public.homepage_text_drafts (
  section_key text primary key check (section_key in ('welcome', 'introduction')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.homepage_text_revisions (
  id uuid primary key default gen_random_uuid(),
  section_key text not null check (section_key in ('welcome', 'introduction')),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now()
);

create index if not exists homepage_text_revisions_idx on public.homepage_text_revisions(section_key, published_at desc);

alter table public.homepage_text_drafts enable row level security;
alter table public.homepage_text_revisions enable row level security;
revoke all on public.homepage_text_drafts, public.homepage_text_revisions from anon, authenticated;
grant select on public.homepage_text_drafts, public.homepage_text_revisions to authenticated;

drop policy if exists text_drafts_staff_read on public.homepage_text_drafts;
create policy text_drafts_staff_read on public.homepage_text_drafts
  for select to authenticated using (public.has_permission('website.manage'));

drop policy if exists text_revisions_staff_read on public.homepage_text_revisions;
create policy text_revisions_staff_read on public.homepage_text_revisions
  for select to authenticated using (public.has_permission('website.manage'));

-- Hero, welcome and introduction change only through their publish functions, so the generic
-- unpublish-on-edit trigger must leave them alone.
create or replace function public.homepage_unpublish_on_edit()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.section_key in ('hero', 'welcome', 'introduction') then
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

create or replace function public.homepage_text_validate(p_section text, p jsonb)
returns void language plpgsql stable set search_path = '' as $$
declare
  b jsonb;
  label text;
  href text;
begin
  if p_section not in ('welcome', 'introduction') then
    raise exception 'Unknown homepage section.';
  end if;
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'Invalid section content.';
  end if;
  if char_length(coalesce(p->>'title', '')) not between 1 and 120 then
    raise exception 'The heading must be 1 to 120 characters.';
  end if;
  if char_length(coalesce(p->>'body', '')) > 1200 then
    raise exception 'The text must be 1200 characters or fewer.';
  end if;
  if jsonb_typeof(p->'visible') <> 'boolean' then
    raise exception 'Section visibility is missing.';
  end if;

  b := p->'button';
  if b is null or jsonb_typeof(b) <> 'object' then
    raise exception 'Button settings are missing.';
  end if;
  label := coalesce(b->>'label', '');
  href := coalesce(b->>'href', '');
  if char_length(label) > 40 then
    raise exception 'Button labels must be 40 characters or fewer.';
  end if;
  if href <> '' and (href !~ '^/[a-zA-Z0-9/_#?=&.-]{0,199}$' or position('//' in href) > 0 or position('..' in href) > 0) then
    raise exception 'Button destinations must be internal page links such as /services.';
  end if;
  if jsonb_typeof(b->'visible') <> 'boolean' then
    raise exception 'Button visibility is missing.';
  end if;
  if (b->>'visible')::boolean and (label = '' or href = '') then
    raise exception 'A visible button needs a label and a destination.';
  end if;
end $$;

create or replace function public.homepage_text_save_draft(p_section text, p_content jsonb)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();
  perform public.homepage_text_validate(p_section, p_content);
  insert into public.homepage_text_drafts(section_key, content, updated_by, updated_at)
  values (p_section, p_content, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  perform public.cms_log('homepage.text.draft', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

create or replace function public.homepage_text_publish(p_section text)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  d jsonb;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content into d from public.homepage_text_drafts where section_key = p_section;
  if d is null then
    raise exception 'There is no draft to publish.';
  end if;
  perform public.homepage_text_validate(p_section, d);

  -- Keep the currently published version so it can be restored later.
  insert into public.homepage_text_revisions(section_key, content, published_by, published_at)
  select p_section,
         jsonb_build_object(
           'title', title,
           'body', body,
           'visible', enabled,
           'button', coalesce(settings->'button', jsonb_build_object('label', '', 'href', '', 'visible', false))
         ),
         auth.uid(), v_now
  from public.homepage_sections
  where section_key = p_section;

  insert into public.homepage_sections(section_key, title, body, settings, enabled, display_order, publication_status, updated_at)
  values (p_section, d->>'title', coalesce(d->>'body', ''), jsonb_build_object('button', d->'button'),
          (d->>'visible')::boolean, case when p_section = 'welcome' then 2 else 3 end, 'published', v_now)
  on conflict (section_key) do update set
    title = excluded.title, body = excluded.body, settings = excluded.settings,
    enabled = excluded.enabled, publication_status = 'published', updated_at = v_now;

  delete from public.homepage_text_drafts where section_key = p_section;
  perform public.cms_log('homepage.text.publish', null, jsonb_build_object('section', p_section));
  return v_now;
end $$;

create or replace function public.homepage_text_restore_draft(p_revision uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  c jsonb;
  s text;
  v_now timestamptz := now();
begin
  perform public.homepage_hero_check_staff();

  select content, section_key into c, s from public.homepage_text_revisions where id = p_revision;
  if c is null then
    raise exception 'That earlier version was not found.';
  end if;
  perform public.homepage_text_validate(s, c);

  insert into public.homepage_text_drafts(section_key, content, updated_by, updated_at)
  values (s, c, auth.uid(), v_now)
  on conflict (section_key) do update set
    content = excluded.content, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

  perform public.cms_log('homepage.text.restore_draft', null, jsonb_build_object('revision', p_revision));
  return v_now;
end $$;

revoke all on function public.homepage_text_validate(text, jsonb) from public, anon, authenticated;
revoke all on function public.homepage_text_save_draft(text, jsonb) from public, anon;
revoke all on function public.homepage_text_publish(text) from public, anon;
revoke all on function public.homepage_text_restore_draft(uuid) from public, anon;
grant execute on function public.homepage_text_save_draft(text, jsonb) to authenticated;
grant execute on function public.homepage_text_publish(text) to authenticated;
grant execute on function public.homepage_text_restore_draft(uuid) to authenticated;

commit;
