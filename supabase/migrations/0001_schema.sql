-- Sanchalana News TV: database schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Then run seed.sql, then first-admin.sql.
--
-- Security model
--   * Row level security is on for every table.
--   * The mobile app reads as `anon`: published articles, visible videos,
--     sent notifications, settings. It may file content reports, nothing else.
--   * Staff sign in to the admin dashboard. A signed-in user is staff only if
--     they have an active row in `profiles`, which is created when someone an
--     admin invited (staff_invites) confirms their email.
--   * Roles: admin > editor > reporter, same rules as apps/admin/src/lib/permissions.ts.
--   * Every staff change is written to audit_log by triggers (clients cannot write it).
--   * Table access is granted explicitly below ("Grant API access to new
--     tables automatically" is off for this project).

-- ─────────────────────────────────────────────────────────────── types ──
create type public.staff_role as enum ('admin', 'editor', 'reporter');

-- ────────────────────────────────────────────────────────────── tables ──
create table public.categories (
  id text primary key check (id ~ '^[a-z0-9_-]{1,40}$'),
  name_en text not null check (char_length(name_en) between 1 and 60),
  name_kn text not null check (char_length(name_kn) between 1 and 60),
  sort_order int not null default 0,
  visible boolean not null default true
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  email text not null unique,
  role public.staff_role not null,
  active boolean not null default true,
  invited_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.staff_invites (
  email text primary key check (email = lower(email) and email ~ '^\S+@\S+\.\S+$'),
  name text not null check (char_length(name) between 1 and 100),
  role public.staff_role not null,
  invited_by uuid references auth.users (id) on delete set null,
  invited_at timestamptz not null default now()
);

create table public.videos (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{11}$'), -- the YouTube video ID
  kind text not null check (kind in ('video', 'short')),
  title text not null check (char_length(title) between 1 and 300),
  category_id text references public.categories (id) on delete set null,
  featured boolean not null default false,
  hidden boolean not null default false,
  origin text not null default 'manual' check (origin in ('youtube_sync', 'manual')),
  likes int not null default 0,
  published_at timestamptz,
  added_at timestamptz not null default now()
);
create index videos_kind_published on public.videos (kind, published_at desc);

create table public.articles (
  id text primary key default gen_random_uuid()::text,
  slug text not null unique,
  title text not null default '' check (char_length(title) <= 300),
  summary text not null default '' check (char_length(summary) <= 2000),
  body text[] not null default '{}',
  category_id text not null references public.categories (id),
  author text not null default '',
  author_id uuid references auth.users (id) on delete set null,
  publisher text not null default 'Sanchalana News',
  cover_url text,
  source_url text,
  origin text not null default 'manual' check (origin in ('website_sync', 'manual')),
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  is_breaking boolean not null default false,
  breaking_expires_at timestamptz,
  related_video_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
create index articles_status_published on public.articles (status, published_at desc);
create index articles_category_published on public.articles (category_id, published_at desc);

create table public.home_sections (
  key text primary key check (key in ('breaking', 'latest_videos', 'shorts', 'categories', 'articles')),
  enabled boolean not null default true,
  sort_order int not null default 0
);

create table public.app_settings (
  id boolean primary key default true check (id), -- exactly one row
  privacy_policy_url text not null default '',
  terms_url text not null default '',
  min_app_version text not null default '1.0.0',
  auto_push_breaking boolean not null default true,
  breaking_default_hours int not null default 6 check (breaking_default_hours between 1 and 72),
  synced_articles_status text not null default 'draft' check (synced_articles_status in ('draft', 'published')),
  website_feed_url text not null default '',
  youtube_channel_url text not null default '',
  updated_at timestamptz not null default now()
);

create table public.push_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 500),
  target_type text check (target_type in ('article', 'video', 'short')),
  target_id text,
  audience text not null default 'all_opted_in' check (audience in ('all_opted_in')),
  status text not null check (status in ('draft', 'scheduled', 'sent', 'cancelled')),
  auto boolean not null default false,
  scheduled_at timestamptz,
  sent_at timestamptz,
  created_by text not null default '',
  created_by_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((target_type is null) = (target_id is null))
);
create index push_status_sent on public.push_notifications (status, sent_at desc);

create table public.content_reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('article', 'video', 'short')),
  target_id text not null check (char_length(target_id) between 1 and 100),
  reason text not null check (char_length(reason) between 1 and 100),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text not null default '' check (char_length(resolution_note) <= 2000),
  handled_by text,
  handled_by_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index reports_created on public.content_reports (created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_name text not null,
  action text not null,
  entity text not null,
  detail text not null default ''
);
create index audit_at on public.audit_log (at desc);

-- ─────────────────────────────────────────── helpers (not exposed by API) ──
create schema private;

create function private.staff_role() returns public.staff_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.staff_role() is not null
$$;

create function private.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.staff_role() in ('admin', 'editor'), false)
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.staff_role() = 'admin', false)
$$;

create function private.actor_name() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select name from public.profiles where id = auth.uid()), 'System')
$$;

-- seed.sql sets app.seeding = on so loading content does not fill the audit log.
create function private.seeding() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(current_setting('app.seeding', true), '') = 'on'
$$;

create function private.log_audit(p_action text, p_entity text, p_detail text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.seeding() then return; end if;
  insert into public.audit_log (actor_id, actor_name, action, entity, detail)
  values (auth.uid(), private.actor_name(), p_action, p_entity, coalesce(p_detail, ''));
end $$;


-- ──────────────────────────────────────────────────────────── triggers ──
-- Articles: timestamps, author, breaking expiry.
create function private.articles_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.author_id is null then new.author_id := auth.uid(); end if;
    if coalesce(new.author, '') = '' and auth.uid() is not null then new.author := private.actor_name(); end if;
  else
    new.updated_at := now();
    new.created_at := old.created_at;
  end if;
  if new.status = 'published' and new.published_at is null then new.published_at := now(); end if;
  if not new.is_breaking then new.breaking_expires_at := null; end if;
  return new;
end $$;
create trigger articles_before before insert or update on public.articles
for each row execute function private.articles_before();

-- Articles: audit, and automatic push when a published story becomes breaking.
create function private.articles_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r public.articles := case when tg_op = 'DELETE' then old else new end;
  label text := coalesce(nullif(r.title, ''), r.id);
  was_live_breaking boolean := tg_op = 'UPDATE' and old.status = 'published' and old.is_breaking;
begin
  if tg_op = 'INSERT' then
    perform private.log_audit('created', 'article', label);
  elsif tg_op = 'DELETE' then
    perform private.log_audit('deleted', 'article', label);
  elsif new.status is distinct from old.status then
    perform private.log_audit('set status to ' || new.status, 'article', label);
  elsif new.is_breaking is distinct from old.is_breaking then
    perform private.log_audit(case when new.is_breaking then 'marked breaking' else 'removed breaking' end, 'article', label);
  else
    perform private.log_audit('edited', 'article', label);
  end if;

  if tg_op <> 'DELETE' and not private.seeding()
     and new.status = 'published' and new.is_breaking and not was_live_breaking
     and (select auto_push_breaking from public.app_settings limit 1) then
    insert into public.push_notifications (title, body, target_type, target_id, status, auto, created_by)
    values ('Breaking', left(new.title, 500), 'article', new.id, 'sent', true, 'System');
  end if;
  return null;
end $$;
create trigger articles_after after insert or update or delete on public.articles
for each row execute function private.articles_after();

create function private.videos_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  changes text;
begin
  if tg_op = 'INSERT' then
    perform private.log_audit('added', new.kind, new.title);
  elsif tg_op = 'DELETE' then
    perform private.log_audit('removed', old.kind, old.title);
  else
    select string_agg(n.key || ' → ' || coalesce(n.value #>> '{}', 'none'), ', ') into changes
    from jsonb_each(to_jsonb(new)) n
    where n.value is distinct from to_jsonb(old) -> n.key;
    if changes is not null then perform private.log_audit(changes, 'video', new.title); end if;
  end if;
  return null;
end $$;
create trigger videos_after after insert or update or delete on public.videos
for each row execute function private.videos_after();

-- Notifications: who created it, when it was sent.
create function private.push_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if not new.auto then
      new.created_by_id := auth.uid();
      new.created_by := private.actor_name();
    end if;
    new.created_at := now();
    if new.status <> 'scheduled' then new.scheduled_at := null; end if;
  end if;
  if new.status = 'sent' and new.sent_at is null then new.sent_at := now(); end if;
  return new;
end $$;
create trigger push_before before insert or update on public.push_notifications
for each row execute function private.push_before();

create function private.push_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.auto then return null; end if;
  if tg_op = 'INSERT' then
    perform private.log_audit(
      case new.status when 'sent' then 'sent push' when 'scheduled' then 'scheduled push' else 'saved push draft' end,
      'notification', new.title);
  elsif new.status is distinct from old.status then
    perform private.log_audit(case when new.status = 'cancelled' then 'cancelled push' else 'set push to ' || new.status end,
      'notification', new.title);
  end if;
  return null;
end $$;
create trigger push_after after insert or update on public.push_notifications
for each row execute function private.push_after();

-- Reports: record who handled it.
create function private.reports_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.handled_by := private.actor_name();
  new.handled_by_id := auth.uid();
  return new;
end $$;
create trigger reports_before before update on public.content_reports
for each row execute function private.reports_before();

create function private.reports_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.log_audit('marked report ' || new.status, 'report', coalesce(nullif(new.resolution_note, ''), new.reason));
  return null;
end $$;
create trigger reports_after after update on public.content_reports
for each row execute function private.reports_after();

-- Staff accounts. A profile is created only once the invited person has
-- confirmed their email address, so nobody can claim an invite they don't own.
create function private.claim_invite(p_user uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  inv public.staff_invites;
begin
  select * into inv from public.staff_invites where email = lower(p_email);
  if not found or exists (select 1 from public.profiles where id = p_user) then return; end if;
  insert into public.profiles (id, name, email, role, invited_at)
  values (p_user, inv.name, inv.email, inv.role, inv.invited_at);
  delete from public.staff_invites where email = inv.email;
  insert into public.audit_log (actor_id, actor_name, action, entity, detail)
  values (p_user, inv.name, 'joined as ' || inv.role, 'user', inv.email);
end $$;

create function private.on_auth_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    perform private.claim_invite(new.id, new.email);
  end if;
  return null;
end $$;
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at on auth.users
for each row execute function private.on_auth_user();

-- Inviting someone who already has a confirmed account gives them access straight away.
create function private.invites_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  u record;
begin
  if tg_op = 'DELETE' then
    -- Deleted because the person joined (claim_invite) is not a cancellation.
    if not exists (select 1 from public.profiles where email = old.email) then
      perform private.log_audit('cancelled invite', 'user', old.email);
    end if;
    return null;
  end if;
  if tg_op = 'INSERT' then
    perform private.log_audit('invited as ' || new.role, 'user', new.email);
  end if;
  select id, email into u from auth.users
  where lower(email) = new.email and email_confirmed_at is not null limit 1;
  if found then perform private.claim_invite(u.id, u.email); end if;
  return null;
end $$;
create trigger invites_after after insert or update or delete on public.staff_invites
for each row execute function private.invites_after();

create function private.invites_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.email := lower(trim(new.email));
  if exists (select 1 from public.profiles where email = new.email) then
    raise exception 'This person is already on the staff list' using errcode = '23505';
  end if;
  if tg_op = 'INSERT' then new.invited_by := auth.uid(); new.invited_at := now(); end if;
  return new;
end $$;
create trigger invites_before before insert or update on public.staff_invites
for each row execute function private.invites_before();

create function private.profiles_before() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'admin' and old.active and (new.role <> 'admin' or not new.active)
     and not exists (select 1 from public.profiles where role = 'admin' and active and id <> old.id) then
    raise exception 'There must always be at least one active admin' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger profiles_before before update on public.profiles
for each row execute function private.profiles_before();

create function private.profiles_after() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role then
    perform private.log_audit('changed role to ' || new.role, 'user', new.email);
  end if;
  if new.active is distinct from old.active then
    perform private.log_audit(case when new.active then 'reactivated' else 'deactivated' end, 'user', new.email);
  end if;
  return null;
end $$;
create trigger profiles_after after update on public.profiles
for each row execute function private.profiles_after();

create function private.settings_after() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  changed text;
begin
  select string_agg(n.key, ', ') into changed from jsonb_each(to_jsonb(new)) n
  where n.key <> 'updated_at' and n.value is distinct from to_jsonb(old) -> n.key;
  if changed is not null then perform private.log_audit('updated settings', 'settings', changed); end if;
  return null;
end $$;
create trigger settings_after after update on public.app_settings
for each row execute function private.settings_after();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger settings_touch before update on public.app_settings
for each row execute function private.touch_updated_at();

-- ─────────────────────────────────────────────── functions the API can call ──
-- Dashboard calls this after a password sign-in.
create function public.log_sign_in() returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() and active;
  if found then perform private.log_audit('signed in', 'session', p.name || ' (' || p.role || ')'); end if;
end $$;

-- Saves the whole home layout in one go: [{"key":"breaking","enabled":true}, …] in display order.
create function public.save_home_sections(sections jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_editor() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.home_sections h
  set enabled = (s.value ->> 'enabled')::boolean, sort_order = s.ordinality - 1
  from jsonb_array_elements(sections) with ordinality s
  where h.key = s.value ->> 'key';
  perform private.log_audit('updated home layout', 'home',
    (select string_agg(s.value ->> 'key', ' → ' order by s.ordinality)
     from jsonb_array_elements(sections) with ordinality s where (s.value ->> 'enabled')::boolean));
end $$;

-- Saves names, order and visibility of all categories: [{"id","nameEn","nameKn","visible"}, …] in display order.
create function public.save_categories(categories jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_editor() then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.categories c
  set name_en = s.value ->> 'nameEn', name_kn = s.value ->> 'nameKn',
      visible = (s.value ->> 'visible')::boolean, sort_order = s.ordinality - 1
  from jsonb_array_elements(categories) with ordinality s
  where c.id = s.value ->> 'id';
  perform private.log_audit('updated categories', 'categories', '');
end $$;

revoke all on function public.log_sign_in(), public.save_home_sections(jsonb), public.save_categories(jsonb)
  from public, anon;
grant execute on function public.log_sign_in(), public.save_home_sections(jsonb), public.save_categories(jsonb)
  to authenticated;

-- Policies call the role helpers as the requesting user; nothing else in
-- `private` is callable by API users (and the schema is not exposed by the API).
revoke all on schema private from public;
revoke all on all functions in schema private from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.staff_role(), private.is_staff(), private.is_editor(), private.is_admin()
  to anon, authenticated;

-- ───────────────────────────────────────────────────── row level security ──
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_invites enable row level security;
alter table public.videos enable row level security;
alter table public.articles enable row level security;
alter table public.home_sections enable row level security;
alter table public.app_settings enable row level security;
alter table public.push_notifications enable row level security;
alter table public.content_reports enable row level security;
alter table public.audit_log enable row level security;

create policy "read visible categories" on public.categories for select to anon, authenticated
  using (visible or (select private.is_staff()));
create policy "editors change categories" on public.categories for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "read published articles" on public.articles for select to anon, authenticated
  using (status = 'published' or (select private.is_staff()));
create policy "staff create articles" on public.articles for insert to authenticated
  with check (
    (select private.is_editor())
    or ((select private.is_staff()) and author_id = (select auth.uid())
        and status in ('draft', 'review') and not is_breaking)
  );
create policy "staff edit articles" on public.articles for update to authenticated
  using (
    (select private.is_editor())
    or ((select private.is_staff()) and author_id = (select auth.uid()) and status in ('draft', 'review'))
  )
  with check (
    (select private.is_editor())
    or ((select private.is_staff()) and author_id = (select auth.uid())
        and status in ('draft', 'review') and not is_breaking)
  );
create policy "admins delete articles" on public.articles for delete to authenticated
  using ((select private.is_admin()));

create policy "read visible videos" on public.videos for select to anon, authenticated
  using (not hidden or (select private.is_staff()));
create policy "editors add videos" on public.videos for insert to authenticated
  with check ((select private.is_editor()));
create policy "editors change videos" on public.videos for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editors remove videos" on public.videos for delete to authenticated
  using ((select private.is_editor()));

create policy "read home layout" on public.home_sections for select to anon, authenticated using (true);
create policy "editors change home layout" on public.home_sections for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "read settings" on public.app_settings for select to anon, authenticated using (true);
create policy "admins change settings" on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "read sent notifications" on public.push_notifications for select to anon, authenticated
  using (status = 'sent' or (select private.is_staff()));
create policy "editors create notifications" on public.push_notifications for insert to authenticated
  with check ((select private.is_editor()) and not auto);
create policy "editors change notifications" on public.push_notifications for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "anyone files a report" on public.content_reports for insert to anon, authenticated
  with check (status = 'open');
create policy "editors read reports" on public.content_reports for select to authenticated
  using ((select private.is_editor()));
create policy "editors handle reports" on public.content_reports for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));

create policy "see own profile, admins see all" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy "admins change staff" on public.profiles for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "admins manage invites" on public.staff_invites for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "admins read audit log" on public.audit_log for select to authenticated
  using ((select private.is_admin()));

-- ─────────────────────────────────────────────────────────────── grants ──
-- Column lists keep staff-only fields (author IDs, names) out of the public app.
grant select on public.categories, public.videos, public.home_sections, public.app_settings to anon, authenticated;
grant select (id, slug, title, summary, body, category_id, author, publisher, cover_url, source_url,
  status, is_breaking, breaking_expires_at, related_video_ids, created_at, updated_at, published_at)
  on public.articles to anon;
grant select (id, title, body, target_type, target_id, status, auto, sent_at, created_at)
  on public.push_notifications to anon;
grant insert (target_type, target_id, reason, details) on public.content_reports to anon, authenticated;

grant select, insert, update, delete on public.articles to authenticated;
grant insert, update, delete on public.videos to authenticated;
grant update (name_en, name_kn, sort_order, visible) on public.categories to authenticated;
grant update (enabled, sort_order) on public.home_sections to authenticated;
grant update (privacy_policy_url, terms_url, min_app_version, auto_push_breaking, breaking_default_hours,
  synced_articles_status, website_feed_url, youtube_channel_url) on public.app_settings to authenticated;
grant select, insert on public.push_notifications to authenticated;
grant update (status) on public.push_notifications to authenticated;
grant select on public.content_reports to authenticated;
grant update (status, resolution_note) on public.content_reports to authenticated;
grant select on public.profiles to authenticated;
grant update (role, active) on public.profiles to authenticated;
grant select, insert, update, delete on public.staff_invites to authenticated;
grant select on public.audit_log to authenticated;

-- Server-side code (future sync and push jobs) uses the secret key.
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
