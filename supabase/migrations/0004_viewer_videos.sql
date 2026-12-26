-- Viewer videos. Run in the SQL Editor after 0001–0003 (safe to run again).
--
-- Signed-in readers record a video in the app. The file goes to Google Drive
-- (apps/admin/src/lib/viewer-video-server.ts); this table holds everything else.
--   uploading → the app has asked for an upload, the file may not be there yet
--   pending   → waiting for an editor or admin
--   approved  → visible in the app
-- Rejecting deletes the Drive file and then the row, so nothing is kept.

create table if not exists public.viewer_videos (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{10,100}$'), -- the Google Drive file ID
  user_id uuid references auth.users (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  -- Small still taken while recording, stored inline so lists need no extra downloads.
  poster text not null default '' check (poster = '' or poster ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
  status text not null default 'uploading' check (status in ('uploading', 'pending', 'approved')),
  attempts int not null default 1,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  constraint viewer_videos_poster_size check (char_length(poster) <= 60000)
);
create unique index if not exists viewer_videos_one_upload on public.viewer_videos (user_id) where status = 'uploading';
create index if not exists viewer_videos_status on public.viewer_videos (status, published_at desc);

-- Step 1 of sending: reserves p_id for the caller. Returns the ID of their previous
-- unfinished upload, if any, so the server can delete that file.
create or replace function public.start_viewer_video(p_id text, p_title text, p_poster text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  old record;
begin
  if me is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(me::text)); -- two taps on Send must not slip past the limits
  if (select count(*) from public.viewer_videos where user_id = me and status = 'pending') >= 3 then
    raise exception 'viewer_video_limit' using errcode = 'P0001';
  end if;
  select id, attempts, created_at into old from public.viewer_videos where user_id = me and status = 'uploading';
  if old.id is null then
    insert into public.viewer_videos (id, user_id, title, poster) values (p_id, me, btrim(p_title), p_poster);
    return null;
  end if;
  -- Unfinished uploads can leave files behind in Drive, so restarts are limited per day.
  if old.attempts >= 10 and old.created_at > now() - interval '1 day' then
    raise exception 'viewer_video_limit' using errcode = 'P0001';
  end if;
  update public.viewer_videos
  set id = p_id, title = btrim(p_title), poster = p_poster,
      attempts = case when old.created_at > now() - interval '1 day' then old.attempts + 1 else 1 end,
      created_at = case when old.created_at > now() - interval '1 day' then old.created_at else now() end
  where id = old.id;
  return old.id;
end $$;

-- Step 2: the file is in Drive, put it in the review queue.
create or replace function public.submit_viewer_video(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.viewer_videos set status = 'pending', created_at = now()
  where id = p_id and user_id = auth.uid() and status = 'uploading';
  if not found then raise exception 'No such upload' using errcode = '42501'; end if;
end $$;

-- Who sent what, for reviewers only. Read live from the accounts, so a deleted account leaves no email behind.
create or replace function public.viewer_video_senders() returns table (id text, email text)
language sql stable security definer set search_path = '' as $$
  select v.id, u.email::text from public.viewer_videos v join auth.users u on u.id = v.user_id
  where (select private.is_editor())
$$;

revoke all on function public.start_viewer_video(text, text, text), public.submit_viewer_video(text),
  public.viewer_video_senders() from public, anon;
grant execute on function public.start_viewer_video(text, text, text), public.submit_viewer_video(text),
  public.viewer_video_senders() to authenticated;

-- Reviewers can only move a waiting video to approved.
create or replace function private.viewer_videos_before() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if old.status <> 'pending' then raise exception 'Only waiting videos can be accepted'; end if;
    new.published_at := now();
  elsif old.status = 'approved' and new.status <> 'approved' then
    raise exception 'Delete a published video instead';
  end if;
  return new;
end $$;
drop trigger if exists viewer_videos_before on public.viewer_videos;
create trigger viewer_videos_before before update on public.viewer_videos
for each row execute function private.viewer_videos_before();

create or replace function private.viewer_videos_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform private.log_audit(case when old.status = 'approved' then 'removed' else 'rejected' end, 'viewer video', old.title);
  elsif new.status = 'approved' and old.status <> 'approved' then
    perform private.log_audit('accepted', 'viewer video', new.title);
  end if;
  return null;
end $$;
drop trigger if exists viewer_videos_after on public.viewer_videos;
create trigger viewer_videos_after after update or delete on public.viewer_videos
for each row execute function private.viewer_videos_after();
revoke all on function private.viewer_videos_before(), private.viewer_videos_after() from public;

alter table public.viewer_videos enable row level security;
drop policy if exists "read approved viewer videos" on public.viewer_videos;
create policy "read approved viewer videos" on public.viewer_videos for select to anon, authenticated
  using (status = 'approved' or (select private.is_editor()));
drop policy if exists "editors accept viewer videos" on public.viewer_videos;
create policy "editors accept viewer videos" on public.viewer_videos for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));
drop policy if exists "editors delete viewer videos" on public.viewer_videos;
create policy "editors delete viewer videos" on public.viewer_videos for delete to authenticated
  using ((select private.is_editor()));

-- New tables may start with every privilege for the API roles, so clear those first.
-- user_id is not readable: it would link a reader's videos together.
revoke all on public.viewer_videos from anon, authenticated;
grant select (id, title, poster, status, created_at, published_at) on public.viewer_videos to anon, authenticated;
grant update (status), delete on public.viewer_videos to authenticated;

-- A "Viewer videos" row on Home, last by default; staff can move it in Home & categories.
alter table public.home_sections drop constraint if exists home_sections_key_check;
alter table public.home_sections add constraint home_sections_key_check
  check (key in ('breaking', 'latest_videos', 'shorts', 'categories', 'articles', 'viewer_videos'));
insert into public.home_sections (key, enabled, sort_order)
select 'viewer_videos', true, coalesce(max(sort_order), 0) + 1 from public.home_sections
on conflict (key) do nothing;

notify pgrst, 'reload schema';
