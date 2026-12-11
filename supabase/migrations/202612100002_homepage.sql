-- Apply once after Phase 2 migration, on a fresh project.
begin;
create table public.homepage_sections(id uuid primary key default gen_random_uuid(),section_key text not null unique check(section_key in ('hero','welcome','introduction','quick_access','announcements','news','events','tournaments','projects','programs','statistics','gallery','emergency')),title text not null default '',body text not null default '',image_path text,enabled boolean not null default true,display_order integer not null default 0,publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.homepage_items(id uuid primary key default gen_random_uuid(),section_key text not null check(section_key in ('announcements','news','events','tournaments','projects','programs','statistics','gallery','emergency')),title text not null check(length(title) between 1 and 180),summary text not null default '',category text,image_path text,destination_href text,event_date timestamptz,venue text,status_label text,metric_value text,metric_label text,progress_percent integer check(progress_percent between 0 and 100),display_order integer not null default 0,publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create index homepage_items_public_idx on public.homepage_items(section_key,display_order,created_at desc) where publication_status='published';
alter table public.homepage_sections enable row level security;
alter table public.homepage_items enable row level security;
revoke all on public.homepage_sections,public.homepage_items from anon,authenticated;
grant select on public.homepage_sections,public.homepage_items to anon,authenticated;
create policy homepage_sections_read on public.homepage_sections for select to anon,authenticated using(publication_status='published' and enabled=true);
create policy homepage_items_read on public.homepage_items for select to anon,authenticated using(publication_status='published');
commit;
