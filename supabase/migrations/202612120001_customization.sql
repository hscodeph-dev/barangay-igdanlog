begin;
create table public.website_settings(id boolean primary key default true check(id),website_name text not null default 'Barangay Igdanlog',tagline text not null default '',logo_path text,favicon_path text,contact_email text,contact_phone text,footer_text text,publication_status text not null default 'draft' check(publication_status in ('draft','published')),updated_at timestamptz not null default now());
create table public.website_appearance(id boolean primary key default true check(id),primary_color text not null default '#005c40' check(primary_color ~ '^#[0-9A-Fa-f]{6}$'),secondary_color text not null default '#102149' check(secondary_color ~ '^#[0-9A-Fa-f]{6}$'),hero_path text,updated_at timestamptz not null default now());
create table public.navigation_items(id uuid primary key default gen_random_uuid(),label text not null,href text not null check(href ~ '^/[a-zA-Z0-9_/#?-]*$'),display_order int not null default 0,enabled boolean not null default true);
create table public.social_media_links(id uuid primary key default gen_random_uuid(),platform text not null unique check(platform in ('facebook','youtube','tiktok')),url text not null check(url ~ '^https://'),enabled boolean not null default false);
create table public.homepage_customization(id uuid primary key default gen_random_uuid(),section_key text not null unique,enabled boolean not null default true,display_order int not null default 0);
create table public.website_customization_audit(id uuid primary key default gen_random_uuid(),actor_id uuid references public.profiles(id),action text not null,details jsonb not null default '{}'::jsonb,created_at timestamptz not null default now());
do $$ declare t text;begin foreach t in array array['website_settings','website_appearance','navigation_items','social_media_links','homepage_customization','website_customization_audit'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
grant select on public.website_settings,public.website_appearance,public.navigation_items,public.social_media_links,public.homepage_customization to anon,authenticated;
create policy settings_public on public.website_settings for select to anon,authenticated using(publication_status='published');
create policy appearance_public on public.website_appearance for select to anon,authenticated using(exists(select 1 from public.website_settings where publication_status='published'));
create policy navigation_public on public.navigation_items for select to anon,authenticated using(enabled=true);
create policy social_public on public.social_media_links for select to anon,authenticated using(enabled=true);
create policy homepage_custom_public on public.homepage_customization for select to anon,authenticated using(true);
-- No direct browser write permissions. Trusted owner SQL can stage configuration until reviewed server actions are implemented.
commit;
