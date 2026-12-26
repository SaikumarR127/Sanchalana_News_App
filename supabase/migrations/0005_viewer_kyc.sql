-- Viewer KYC. Run in the SQL Editor after 0004 (safe to run again; don't run 0004 again after this).
--
-- A reader gives their name, phone number and PAN or Aadhaar once, before their first video.
-- The details are what the reader typed: their format is checked, not whose they are.
--
-- Aadhaar: only the last 4 digits may ever be stored. UIDAI does not let organisations like
-- this one keep the number, so the app cuts it down and the check below refuses a full one.
-- The full PAN is visible only here in Supabase; the dashboard shows its last 4 characters.

create table if not exists public.viewer_kyc (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade, -- erased with the account
  name text not null check (char_length(btrim(name)) between 2 and 100),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  id_type text not null check (id_type in ('aadhaar', 'pan')),
  id_number text not null,
  created_at timestamptz not null default now(), -- when they agreed to the notice on the form
  constraint viewer_kyc_id_number check (
    case id_type when 'aadhaar' then id_number ~ '^[0-9]{4}$' else id_number ~ '^[A-Z]{3}P[A-Z][0-9]{4}[A-Z]$' end
  )
);

-- Readers add their own details once and can only see that they have; they can't change them after sending videos.
alter table public.viewer_kyc enable row level security;
drop policy if exists "readers add their own kyc" on public.viewer_kyc;
create policy "readers add their own kyc" on public.viewer_kyc for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists "readers see that they did kyc" on public.viewer_kyc;
create policy "readers see that they did kyc" on public.viewer_kyc for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.viewer_kyc from anon, authenticated;
grant insert (name, phone, id_type, id_number), select (user_id) on public.viewer_kyc to authenticated;

-- No upload without KYC. start_viewer_video sets the ID each time an upload starts or restarts.
create or replace function private.viewer_videos_need_kyc() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.viewer_kyc where user_id = new.user_id) then
    raise exception 'viewer_video_kyc' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function private.viewer_videos_need_kyc() from public;
drop trigger if exists viewer_videos_need_kyc on public.viewer_videos;
create trigger viewer_videos_need_kyc before insert or update of id on public.viewer_videos
for each row execute function private.viewer_videos_need_kyc();

-- Who sent what, for reviewers only, now with their KYC details.
drop function if exists public.viewer_video_senders();
create function public.viewer_video_senders()
returns table (id text, email text, name text, phone text, id_type text, id_last4 text)
language sql stable security definer set search_path = '' as $$
  select v.id, u.email::text, k.name, k.phone, k.id_type, right(k.id_number, 4)
  from public.viewer_videos v
  join auth.users u on u.id = v.user_id
  left join public.viewer_kyc k on k.user_id = v.user_id
  where (select private.is_editor())
$$;
revoke all on function public.viewer_video_senders() from public, anon;
grant execute on function public.viewer_video_senders() to authenticated;

notify pgrst, 'reload schema';
