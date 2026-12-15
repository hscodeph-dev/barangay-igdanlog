-- Minimal stand-ins for the content tables that homepage lists read. Only the columns the checks use.
do $$
declare t text;
begin
  foreach t in array array['announcements','news','events','tournaments','projects','programs','gallery_photos'] loop
    execute format('create table public.%I (id uuid primary key default gen_random_uuid(), title text not null default ''x'', publication_status text not null default ''draft'', publish_at timestamptz)', t);
  end loop;
end $$;

-- Verified population statistics and emergency contacts, as the existing modules define them.
create table public.population_statistics (
  id uuid primary key default gen_random_uuid(),
  metric_label text not null default 'x',
  metric_value numeric(16,2) not null default 0,
  as_of_date date not null default '2024-12-31',
  source_label text not null default 'x',
  publication_status text not null default 'draft'
);
create table public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'x',
  phone text not null default 'x',
  description text not null default '',
  publication_status text not null default 'draft'
);
