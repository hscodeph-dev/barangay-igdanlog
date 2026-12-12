-- Phase 13. Run after 010, once only. No real contact details are seeded.
begin;
create extension if not exists pgcrypto;
create table public.contact_information(id boolean primary key default true check(id),phone text,email text,address text,office_hours text,map_url text,hall_image_path text,publication_status text not null default 'draft' check(publication_status in ('draft','published','archived')),updated_at timestamptz not null default now(),check(map_url is null or map_url ~ '^https://(www[.])?google[.]com/maps/'));
create table public.emergency_contacts(id uuid primary key default gen_random_uuid(),name text not null,phone text not null,description text not null default '',icon_key text not null default 'phone',display_order integer not null default 0,publication_status text not null default 'draft' check(publication_status in ('draft','published','archived')));
create table public.faqs(id uuid primary key default gen_random_uuid(),question text not null,answer text not null,display_order integer not null default 0,publication_status text not null default 'draft' check(publication_status in ('draft','published','archived')));
create table public.contact_inquiries(id uuid primary key default gen_random_uuid(),full_name text not null,email text not null,contact_number text,subject text not null,message text not null,status text not null default 'new' check(status in ('new','in_progress','resolved','archived')),created_at timestamptz not null default now());
create index contact_inquiries_created_idx on public.contact_inquiries(created_at desc);
do $$ declare t text;begin foreach t in array array['contact_information','emergency_contacts','faqs','contact_inquiries'] loop execute format('alter table public.%I enable row level security',t);execute format('revoke all on public.%I from anon,authenticated',t);end loop;end $$;
grant select on public.contact_information,public.emergency_contacts,public.faqs to anon,authenticated;
create policy contact_public on public.contact_information for select to anon,authenticated using(publication_status='published');
create policy emergency_public on public.emergency_contacts for select to anon,authenticated using(publication_status='published');
create policy faqs_public on public.faqs for select to anon,authenticated using(publication_status='published');
-- Contact inquiries are private. No direct browser read/write grants or RLS policies.
-- A narrowly scoped RPC is the only anonymous submission path.
create function public.submit_contact_inquiry(p_name text,p_email text,p_phone text,p_subject text,p_message text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_email text:=lower(trim(p_email));
begin
 if length(trim(coalesce(p_name,''))) not between 2 and 120 or length(v_email)>254 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or length(coalesce(p_phone,''))>35 or length(trim(coalesce(p_subject,''))) not between 3 and 120 or length(trim(coalesce(p_message,''))) not between 10 and 4000 then raise exception 'Invalid contact information';end if;
 -- Per-email database rate limit. Production must add IP/edge rate limiting and CAPTCHA.
 perform pg_advisory_xact_lock(hashtext(v_email));
 if (select count(*) from public.contact_inquiries where email=v_email and created_at>now()-interval '1 hour')>=3 then raise exception 'Submission limit reached';end if;
 insert into public.contact_inquiries(full_name,email,contact_number,subject,message) values(trim(p_name),v_email,nullif(trim(p_phone),''),trim(p_subject),trim(p_message)) returning id into v_id;
 return v_id;
end;$$;
revoke all on function public.submit_contact_inquiry(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.submit_contact_inquiry(text,text,text,text,text) to anon,authenticated;
commit;
