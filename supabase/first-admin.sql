-- Makes you the first admin of the dashboard.
-- 1. Replace the email and name below with your own.
-- 2. Run this in the SQL Editor.
-- 3. Open the admin dashboard, choose "Create account" with the SAME email,
--    and click the confirmation link Supabase emails you. You're then signed in as admin.
-- After that, invite other staff from the dashboard's Users page instead.
insert into public.staff_invites (email, name, role)
values (lower('you@example.com'), 'Your Name', 'admin')
on conflict (email) do update set role = 'admin', name = excluded.name;
