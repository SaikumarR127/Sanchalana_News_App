-- Indexes for the lists the app and dashboard filter and sort. Run in the SQL Editor after 0006 (safe to run again).
-- Only speed: no data, access rule or result changes. supabase/tests/indexes.test.mjs checks that each one is used.
--
-- No index for the text search in News: Postgres checks row level security before ILIKE, so it could never use one.

-- App
create index if not exists articles_breaking on public.articles (breaking_expires_at) where is_breaking and status = 'published';
create index if not exists videos_kind_featured on public.videos (kind, featured desc, published_at desc nulls last);

-- Dashboard, newest first
create index if not exists articles_updated on public.articles (updated_at desc);
create index if not exists videos_added on public.videos (added_at desc);
create index if not exists push_created on public.push_notifications (created_at desc);
create index if not exists viewer_videos_created on public.viewer_videos (created_at desc);
create index if not exists viewer_kyc_queue on public.viewer_kyc ((status = 'pending') desc, created_at desc);

-- A reader's own videos: the limit on waiting ones, and deleting their account
create index if not exists viewer_videos_user on public.viewer_videos (user_id);

-- Shows the result: 8 rows.
select tablename, indexname from pg_indexes where schemaname = 'public' and indexname in (
  'articles_breaking', 'videos_kind_featured', 'articles_updated', 'videos_added', 'push_created',
  'viewer_videos_created', 'viewer_kyc_queue', 'viewer_videos_user') order by 1, 2;
