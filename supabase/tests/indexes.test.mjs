// Checks that Postgres uses the indexes from 0007 for the app's queries, in a throwaway Postgres (never the real project).
// Run from this folder: npm install --no-save @electric-sql/pglite && node indexes.test.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const M = new URL('../migrations/', import.meta.url);
const db = new PGlite();
// The parts of Supabase the migrations rely on.
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
for (const f of ['0001_schema', '0004_viewer_videos', '0005_viewer_kyc', '0006_kyc_approval', '0007_indexes', '0007_indexes'])
  await db.exec(readFileSync(new URL(f + '.sql', M), 'utf8')); // 0007 twice: safe to run again

// Postgres ignores indexes on small tables, so fill them. Triggers are off while loading.
const uid = (n) => `('00000000-0000-0000-0000-' || lpad((${n})::text, 12, '0'))::uuid`;
const mixed = `now() - (g * 7919 % 5000) * interval '1 minute'`;
await db.exec(`
  set session_replication_role = replica;
  insert into auth.users (id, email) select ${uid('g')}, 'u' || g || '@x.test' from generate_series(1, 5000) g;
  insert into public.profiles (id, name, email, role) values (${uid(1)}, 'Boss', 'u1@x.test', 'admin');
  insert into public.categories (id, name_en, name_kn) values ('state', 'State', 'State');
  insert into public.articles (id, slug, category_id, status, is_breaking, breaking_expires_at, updated_at, published_at)
    select g, g, 'state', 'published', g % 50 = 0, now() + interval '1 hour', ${mixed}, now() from generate_series(1, 5000) g;
  insert into public.videos (id, kind, title, featured, published_at, added_at)
    select lpad(g::text, 11, '0'), case when g % 3 = 0 then 'short' else 'video' end, 'v', g % 500 = 0, ${mixed}, ${mixed} from generate_series(1, 5000) g;
  insert into public.push_notifications (title, status, created_at) select 'p', 'sent', ${mixed} from generate_series(1, 5000) g;
  insert into public.viewer_videos (id, user_id, title, status, created_at)
    select 'DriveFile_' || g, ${uid('g % 1000 + 1')}, 't', case when g % 2 = 0 then 'pending' else 'approved' end, ${mixed} from generate_series(1, 5000) g;
  insert into public.viewer_kyc (user_id, name, phone, id_type, id_number, status, created_at)
    select ${uid('g')}, 'nm', '9876543210', 'pan', 'ABCPE1234F', case when g % 100 = 0 then 'pending' else 'approved' end, ${mixed} from generate_series(1, 5000) g;
  set session_replication_role = default;
  analyze;
`);

// The same filters and sorting as apps/mobile/src/data/api.ts, apps/admin/src/lib/store.tsx and the SQL functions.
const uses = async (index, role, query) => {
  await db.exec(`select set_config('test.uid', '${role === 'anon' ? '' : '00000000-0000-0000-0000-000000000001'}', false); set role ${role}`);
  const plan = (await db.query('explain ' + query)).rows.map((r) => r['QUERY PLAN']).join('\n');
  await db.exec('reset role');
  assert.match(plan, new RegExp(`\\b${index}\\b`), `${index} is not used:\n${plan}`);
};
await uses('articles_breaking', 'anon', `select id from public.articles where status = 'published' and is_breaking = true and breaking_expires_at > now() order by updated_at desc limit 10`);
await uses('videos_kind_featured', 'anon', `select id from public.videos where kind = 'video' order by featured desc, published_at desc nulls last limit 20`);
await uses('articles_updated', 'authenticated', 'select * from public.articles order by updated_at desc limit 1000');
await uses('videos_added', 'authenticated', 'select * from public.videos order by added_at desc limit 1000');
await uses('push_created', 'authenticated', 'select * from public.push_notifications order by created_at desc limit 200');
await uses('viewer_videos_created', 'authenticated', `select id, poster from public.viewer_videos where status <> 'uploading' order by created_at desc limit 200`);
// These two run inside security definer functions, so as the owner.
await uses('viewer_kyc_queue', 'postgres', `select k.user_id, u.email from public.viewer_kyc k join auth.users u on u.id = k.user_id
  where (select private.is_admin()) order by k.status = 'pending' desc, k.created_at desc limit 500`);
await uses('viewer_videos_user', 'postgres', `select count(*) from public.viewer_videos where user_id = ${uid(100)} and status = 'pending'`);
console.log('all index checks passed');
