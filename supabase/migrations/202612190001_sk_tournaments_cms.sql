-- ============================================================================
-- Phase 16.2.7 - SK tournaments: records, ownership and permissions (additive)
--
-- 1. Tournaments get creator, reviewer, review date, rejection reason and updated date
--    (the same ownership columns the other content tables have), with the two-person rule.
-- 2. The permission table gets tournaments (SK scope, review) and tournament categories (catalog).
-- 3. Staff can read tournament drafts they are allowed to see.
--
-- Not in this step: teams, players, matches, results, brackets and standings (Phase 16.2.7 part 2).
--
-- ROLLBACK: 202612190001_sk_tournaments_cms_rollback.sql
-- ============================================================================
begin;

alter table public.tournaments add column if not exists created_by uuid references public.profiles(id) on delete set null;
alter table public.tournaments add column if not exists reviewed_by uuid references public.profiles(id) on delete set null;
alter table public.tournaments add column if not exists reviewed_at timestamptz;
alter table public.tournaments add column if not exists rejection_reason text;
alter table public.tournaments add column if not exists updated_at timestamptz not null default now();

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'tournaments_two_person_chk') then
    alter table public.tournaments add constraint tournaments_two_person_chk check (
      publication_status not in ('approved','published')
      or (reviewed_by is not null and reviewed_at is not null and reviewed_by is distinct from created_by)
    ) not valid;
  end if;
end $$;

drop policy if exists tournaments_staff_read on public.tournaments;
create policy tournaments_staff_read on public.tournaments for select to authenticated
  using (public.cms_can_read('tournaments', created_by, null));
grant select on public.tournaments to authenticated;

-- Permission table (replaces the 16.2.2 version; same rows plus the two tournament rows)
create or replace function public.cms_cfg(p_table text) returns jsonb
language sql immutable set search_path = '' as $$
  select to_jsonb(c) from (values
    ('announcements','barangay','Announcements','review',true,true,true),
    ('news','barangay','News & Updates','review',true,true,true),
    ('events','barangay','Events','review',true,true,false),
    ('services','barangay',null,'review',false,false,false),
    ('projects','barangay',null,'review',true,false,true),
    ('programs','barangay',null,'review',true,false,true),
    ('gallery_albums','barangay',null,'review',false,false,false),
    ('gallery_photos','barangay','Photo Management','review',true,false,true),
    ('gallery_videos','barangay','Video Management','review',true,false,true),
    ('barangay_information','barangay',null,'review',false,false,false),
    ('officials','barangay',null,'review',false,false,false),
    ('facilities','barangay',null,'review',false,false,false),
    ('achievements','barangay',null,'review',false,false,false),
    ('population_statistics','barangay',null,'review',false,false,false),
    ('service_forms','barangay',null,'review',false,false,false),
    ('sk_content','sk',null,'review',true,true,true),
    ('sk_information','sk',null,'review',false,false,false),
    ('homepage_sections','website',null,'simple',false,false,false),
    ('homepage_items','website',null,'simple',false,false,false),
    ('faqs','website',null,'simple',false,false,false),
    ('emergency_contacts','website',null,'simple',false,false,false),
    ('contact_information','website',null,'simple',false,false,false),
    ('announcement_categories','barangay',null,'catalog',false,false,false),
    ('news_categories','barangay',null,'catalog',false,false,false),
    ('event_categories','barangay',null,'catalog',false,false,false),
    ('program_categories','barangay',null,'catalog',false,false,false),
    ('gallery_categories','barangay',null,'catalog',false,false,false),
    ('service_categories','barangay',null,'catalog',false,false,false),
    ('tournaments','sk',null,'review',false,false,false),
    ('tournament_categories','sk',null,'catalog',false,false,false)
  ) as c(tbl, scope, module, flow, official_ok, has_slug_unused, editor_unused)
  where c.tbl = p_table
$$;


commit;
