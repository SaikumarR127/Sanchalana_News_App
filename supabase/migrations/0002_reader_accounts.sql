-- Reader accounts (Google sign-in in the viewer app).
-- Run once in the SQL Editor, after 0001_schema.sql.
--
-- Readers are ordinary Supabase Auth users with no row in `profiles`, so row
-- level security treats them exactly like the public app. Staff are the users
-- an admin invited (staff_invites → profiles), whichever way they sign in.

-- Lets a signed-in reader permanently delete their own account, as the
-- Play Store requires for apps with sign-in. Staff accounts are excluded:
-- an admin deactivates those from the dashboard instead.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Staff accounts are removed by an admin' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
