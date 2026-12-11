-- Phase 9, run once after Phase 8. SK content has separate ownership scope.
begin;
create table public.sk_information(id boolean primary key default true check(id),heading text not null default '',body text not null default '',quote text not null default '',publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')));
create table public.sk_content(id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('announcement','event','project','program','tournament','photo')),slug text not null unique check(slug ~ '^[a-z0-9-]+$'),title text not null,summary text not null default '',body text not null default '',image_path text,location text,event_at timestamptz,ends_at timestamptz,status_label text,progress_percent integer check(progress_percent between 0 and 100),category text,display_order integer not null default 0,featured boolean not null default false,created_by uuid references public.profiles(id),reviewed_by uuid references public.profiles(id),reviewed_at timestamptz,publication_status text not null default 'draft' check(publication_status in ('draft','pending_review','approved','published','rejected','archived')),created_at timestamptz not null default now(),check(ends_at is null or event_at is null or ends_at>=event_at),check(publication_status not in ('approved','published') or (reviewed_by is not null and reviewed_at is not null and reviewed_by is distinct from created_by)));
create index sk_content_public_idx on public.sk_content(kind,display_order,created_at desc) where publication_status='published';
alter table public.sk_information enable row level security;alter table public.sk_content enable row level security;
revoke all on public.sk_information,public.sk_content from anon,authenticated;
grant select on public.sk_information,public.sk_content to anon,authenticated;
create policy sk_information_public on public.sk_information for select to anon,authenticated using(publication_status='published');
create policy sk_content_public on public.sk_content for select to anon,authenticated using(publication_status='published');
commit;
