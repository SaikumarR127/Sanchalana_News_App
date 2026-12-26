-- The shared admin login: username "admin" on the website's login page.
--
-- The apps turn a username into <username>@sanchalana-news.vercel.app, so the
-- account behind "admin" is admin@sanchalana-news.vercel.app. No email is ever
-- sent there; the password is set in the Supabase dashboard.
--
-- 1. Run this file in the SQL Editor (puts the address on the staff list as admin).
-- 2. Authentication → Users → Add user → Create new user:
--      Email:    admin@sanchalana-news.vercel.app
--      Password: the shared admin password
--      Auto Confirm User: ON
--    The account becomes an admin the moment it is created.
-- To change the shared password later: Authentication → Users → that user → Reset password
-- is email-based and won't work here, so delete the user and create it again with the
-- new password (its staff role comes back automatically from this invite if you re-run this file).
insert into public.staff_invites (email, name, role)
values ('admin@sanchalana-news.vercel.app', 'Admin', 'admin')
on conflict (email) do update set role = 'admin', name = excluded.name;
