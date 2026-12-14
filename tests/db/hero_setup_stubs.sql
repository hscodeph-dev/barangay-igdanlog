do $$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if; end $$;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create schema storage;
create table storage.buckets(id text primary key, public boolean default false);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid);
insert into storage.buckets(id, public) values ('public-images', true);
grant usage on schema public to anon, authenticated;
grant usage on schema storage to anon, authenticated;
-- Stub permission check: returns true when the test sets app.perm = 'yes'.
create function public.has_permission(p_code text) returns boolean language sql stable as $$ select coalesce(current_setting('app.perm', true), 'no') = 'yes' $$;
create function public.cms_log(p_action text, p_target uuid, p_details jsonb) returns void language sql as $$ select $$;
create table public.homepage_sections(
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  title text not null default '', body text not null default '', image_path text,
  enabled boolean not null default true, display_order integer not null default 0,
  publication_status text not null default 'draft' check (publication_status in ('draft','pending_review','approved','published','rejected','archived')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.homepage_sections enable row level security;
revoke all on public.homepage_sections from anon, authenticated;
grant select on public.homepage_sections to anon, authenticated;
create policy homepage_sections_read on public.homepage_sections for select to anon, authenticated using (publication_status = 'published' and enabled = true);
-- Original unpublish-on-edit trigger, as created by 202612150001_homepage_about_cms.sql.
create function public.homepage_unpublish_on_edit_orig() returns trigger language plpgsql as $$ begin return new; end $$;
create trigger homepage_sections_unpublish_on_edit before update on public.homepage_sections
  for each row execute function public.homepage_unpublish_on_edit_orig();
insert into public.homepage_sections(section_key, title, body, publication_status, display_order)
  values ('hero', '', '', 'draft', 0);
