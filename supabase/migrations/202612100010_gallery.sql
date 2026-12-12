-- Phase 12. Apply once after Phase 11 migration.
begin;
create table public.gallery_categories (
 id uuid primary key default gen_random_uuid(),
 name text not null unique,
 slug text not null unique check(slug ~ '^[a-z0-9-]+$'),
 display_order integer not null default 0
);
create table public.gallery_albums (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 slug text not null unique check(slug ~ '^[a-z0-9-]+$'),
 description text not null default '',
 cover_path text check(cover_path is null or (cover_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in cover_path)=0)),
 category_id uuid references public.gallery_categories(id) on delete set null,
 display_order integer not null default 0,
 publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),
 created_at timestamptz not null default now()
);
create table public.gallery_photos (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 caption text not null default '',
 image_path text not null check(image_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in image_path)=0),
 alt_text text not null default '',
 taken_on date,
 album_id uuid references public.gallery_albums(id) on delete set null,
 category_id uuid references public.gallery_categories(id) on delete set null,
 display_order integer not null default 0,
 publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),
 created_at timestamptz not null default now()
);
create table public.gallery_videos (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text not null default '',
 platform text not null check(platform in ('youtube','facebook')),
 video_url text not null check(length(video_url) <= 2048 and video_url ~ '^https://'),
 thumbnail_path text check(thumbnail_path is null or (thumbnail_path ~ '^/images/[a-zA-Z0-9_./-]+[.](jpg|jpeg|png|webp)$' and position('..' in thumbnail_path)=0)),
 category_id uuid references public.gallery_categories(id) on delete set null,
 featured boolean not null default false,
 published_on date,
 display_order integer not null default 0,
 publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),
 created_at timestamptz not null default now()
);
create index gallery_photos_public_idx on public.gallery_photos(display_order,created_at desc) where publication_status='published';
create index gallery_videos_public_idx on public.gallery_videos(featured,display_order) where publication_status='published';
create index gallery_albums_public_idx on public.gallery_albums(display_order) where publication_status='published';
do $$ declare t text;begin foreach t in array array['gallery_categories','gallery_albums','gallery_photos','gallery_videos'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);execute format('grant select on public.%I to anon,authenticated',t);end loop;end $$;
create policy gallery_categories_public on public.gallery_categories for select to anon,authenticated using(true);
create policy gallery_albums_public on public.gallery_albums for select to anon,authenticated using(publication_status='published');
create policy gallery_photos_public on public.gallery_photos for select to anon,authenticated using(publication_status='published' and (album_id is null or exists(select 1 from public.gallery_albums a where a.id=album_id and a.publication_status='published')));
create policy gallery_videos_public on public.gallery_videos for select to anon,authenticated using(publication_status='published');
-- Client-side INSERT/UPDATE/DELETE is denied. Future admin CMS must validate platform host and ID on the server.
commit;
