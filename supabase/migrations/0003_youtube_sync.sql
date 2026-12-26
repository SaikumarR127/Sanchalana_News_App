-- YouTube auto-import. Run in the SQL Editor after 0001 and 0002 (safe to run again).
--
-- Every 10 minutes the database reads the public feed of the channel set in the
-- dashboard (Settings → YouTube channel): its 15 newest uploads. Videos and
-- Shorts it hasn't seen before are added to `videos`, visible at once and marked
-- "synced". No API key or Google login is needed.
--
-- Each video is imported only once: if staff delete or hide one, it stays that
-- way. Imports appear in the audit log as added by "System".

create extension if not exists http with schema extensions;      -- fetches the feed
create extension if not exists pg_cron with schema pg_catalog;   -- runs it on a timer

-- Videos the importer has already handled (so deleted ones don't come back).
create table if not exists private.youtube_seen (
  id text primary key,
  seen_at timestamptz not null default now()
);

-- The channel ID behind the channel URL (handles like @name need one page fetch).
create table if not exists private.youtube_channel (
  url text primary key,
  channel_id text not null
);

-- What the dashboard shows under Settings → YouTube channel.
create table if not exists public.sync_status (
  id boolean primary key default true check (id),
  youtube_checked_at timestamptz,
  youtube_added int not null default 0,
  youtube_error text not null default ''
);
insert into public.sync_status (id) values (true) on conflict (id) do nothing;
alter table public.sync_status enable row level security;
drop policy if exists "staff read sync status" on public.sync_status;
create policy "staff read sync status" on public.sync_status for select to authenticated
  using (private.is_staff());
grant select on public.sync_status to authenticated;

create or replace function private.sync_youtube() returns void
language plpgsql security definer set search_path = '' as $$
declare
  page_url text;
  cid text;
  res record;
  added int := 0;
begin
  select youtube_channel_url into page_url from public.app_settings;
  if coalesce(page_url, '') = '' then return; end if;

  begin
    perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '20');

    cid := substring(page_url from '/channel/(UC[0-9A-Za-z_-]{22})');
    if cid is null then
      select channel_id into cid from private.youtube_channel where url = page_url;
    end if;
    if cid is null then
      select status, content into res from extensions.http_get(page_url);
      cid := substring(res.content from '"externalId":"(UC[0-9A-Za-z_-]{22})"');
      if cid is null then
        raise exception 'Could not find the channel ID on % (HTTP %)', page_url, res.status;
      end if;
      insert into private.youtube_channel (url, channel_id) values (page_url, cid)
      on conflict (url) do update set channel_id = excluded.channel_id;
    end if;

    select status, content into res
    from extensions.http_get('https://www.youtube.com/feeds/videos.xml?channel_id=' || cid);
    if res.status <> 200 then
      raise exception 'YouTube feed returned HTTP %', res.status;
    end if;

    with feed as (
      select f.vid, f.title, f.published, f.link
      from xmltable(
        xmlnamespaces('http://www.w3.org/2005/Atom' as a, 'http://www.youtube.com/xml/schemas/2015' as yt),
        '/a:feed/a:entry' passing xmlparse(document res.content)
        columns
          vid text path 'yt:videoId',
          title text path 'a:title',
          published timestamptz path 'a:published',
          link text path 'a:link[@rel="alternate"]/@href'
      ) f
      where f.vid ~ '^[A-Za-z0-9_-]{11}$' and coalesce(btrim(f.title), '') <> ''
    ),
    fresh as (
      select * from feed where not exists (select 1 from private.youtube_seen s where s.id = feed.vid)
    ),
    ins as (
      insert into public.videos (id, kind, title, origin, published_at)
      select vid, case when link like '%/shorts/%' then 'short' else 'video' end,
             left(btrim(title), 300), 'youtube_sync', published
      from fresh
      on conflict (id) do nothing  -- already added by hand
      returning 1
    ),
    seen as (
      insert into private.youtube_seen (id) select vid from fresh on conflict (id) do nothing
    )
    select count(*) into added from ins;

    update public.sync_status
    set youtube_checked_at = now(), youtube_added = added, youtube_error = '';
  exception when others then
    -- Keep the last error for the dashboard instead of failing the timer silently.
    update public.sync_status set youtube_checked_at = now(), youtube_added = 0, youtube_error = sqlerrm;
  end;
end $$;
revoke all on function private.sync_youtube() from public, anon, authenticated;

-- Every 10 minutes (running this file again just replaces the job).
select cron.schedule('youtube-sync', '*/10 * * * *', 'select private.sync_youtube()');

-- First import right away, then show the result.
select private.sync_youtube();
select * from public.sync_status;
