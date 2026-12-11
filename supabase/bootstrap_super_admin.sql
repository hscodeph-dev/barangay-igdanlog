-- Bootstrap the first Super Admin.
-- Run ONLY in the trusted Supabase SQL Editor, never from the app.
-- Before running:
--   1. Create the user in Authentication > Users and confirm their email.
--   2. Replace admin@example.com below with that user's email.
do $$
declare
  admin_email constant text := 'admin@example.com';
  uid uuid;
  rid uuid;
begin
  if lower(admin_email) = 'admin@example.com' then
    raise exception 'Replace placeholder email';
  end if;

  select id into uid
  from auth.users
  where lower(email) = lower(admin_email)
    and email_confirmed_at is not null;
  if uid is null then
    raise exception 'Verified Auth user required for this email';
  end if;

  select id into rid from public.roles where name = 'super_admin';
  if rid is null then
    raise exception 'super_admin role missing in public.roles';
  end if;

  update public.profiles set account_status = 'active' where id = uid;
  if not found then
    raise exception 'Profile missing';
  end if;

  insert into public.user_roles (user_id, role_id)
  values (uid, rid)
  on conflict do nothing;

  insert into public.activity_logs (action, target_id)
  values ('super_admin.bootstrap', uid);
end
$$;