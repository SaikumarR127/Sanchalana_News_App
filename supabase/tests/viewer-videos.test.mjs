// Checks who can send, see, accept and delete viewer videos, in a throwaway Postgres (never the real project).
// Run from this folder: npm install --no-save @electric-sql/pglite && node viewer-videos.test.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert';

const M = new URL('../migrations/', import.meta.url);
const db = new PGlite();
// The parts of Supabase the migrations rely on.
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}', encrypted_password text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`);
await db.exec(readFileSync(new URL('0001_schema.sql', M), 'utf8'));
await db.exec(`insert into public.home_sections (key, enabled, sort_order) values ('breaking',true,0),('latest_videos',true,1),('categories',true,2),('articles',true,3),('shorts',false,4)`);
const sql = readFileSync(new URL('0004_viewer_videos.sql', M), 'utf8');
await db.exec(sql);
await db.exec(sql); // safe to run twice
const kycSql = readFileSync(new URL('0005_viewer_kyc.sql', M), 'utf8');
await db.exec(kycSql);
await db.exec(kycSql);
const approvalSql = readFileSync(new URL('0006_kyc_approval.sql', M), 'utf8');
await db.exec(approvalSql);
await db.exec(approvalSql);
const nameSql = readFileSync(new URL('0008_kyc_name_change.sql', M), 'utf8');
await db.exec(nameSql);
await db.exec(nameSql);

const U = { ann: '00000000-0000-0000-0000-000000000001', bob: '00000000-0000-0000-0000-000000000002', ed: '00000000-0000-0000-0000-000000000003', rep: '00000000-0000-0000-0000-000000000004', boss: '00000000-0000-0000-0000-000000000005' };
for (const [n, id] of Object.entries(U)) await db.query(`insert into auth.users (id, email) values ($1, $2)`, [id, n + '@x.test']);
await db.exec(`insert into public.profiles (id, name, email, role) values ('${U.ed}','Ed','ed@x.test','editor'),('${U.rep}','Rep','rep@x.test','reporter'),('${U.boss}','Boss','boss@x.test','admin')`);

const as = async (who, q, p = []) => {
  await db.exec(`reset role; select set_config('test.uid', '${who ? U[who] : ''}', false); set role ${who ? 'authenticated' : 'anon'}`);
  try { return (await db.query(q, p)).rows; } finally { await db.exec('reset role'); }
};
const fails = async (f, re) => { try { await f(); } catch (e) { assert.match(e.message, re); return; } assert.fail('should have failed: ' + re); };
const id = (n) => 'DriveFile_' + n;
const start = (who, n, t = 'My clip') => as(who, `select public.start_viewer_video($1,$2,$3) r`, [id(n), t, '']);
const submit = (who, n) => as(who, `select public.submit_viewer_video($1)`, [id(n)]);

// KYC first: no upload without it, and only a PAN is accepted
const kyc = (who, type, number, phone = '9876543210', name = 'Ann Test', dob = '1990-02-28') =>
  as(who, 'insert into public.viewer_kyc (name, phone, id_type, id_number, dob) values ($1,$2,$3,$4,$5)', [name, phone, type, number, dob]);
await fails(() => start('ann', 'a'), /viewer_video_kyc/);
await fails(() => kyc(null, 'pan', 'ABCPE1234F'), /permission denied/);
for (const n of ['999941057058', '7058']) await fails(() => kyc('ann', 'aadhaar', n), /row-level security/);
await fails(() => kyc('ann', 'pan', '7058'), /viewer_kyc_id_number/);
await fails(() => kyc('ann', 'pan', 'ABCPE1234F', '12345'), /phone/);
await fails(() => kyc('ann', 'pan', 'ABCPE1234F', '9876543210', '  '), /name/);
for (const dob of [null, '1899-12-31', '2999-01-01']) await fails(() => kyc('ann', 'pan', 'ABCPE1234F', undefined, undefined, dob), /row-level security/);
await kyc('ann', 'pan', 'ABCPE1234F');
await kyc('bob', 'pan', 'ABCPB5678G', '9876543211', 'Bob Test');
await fails(() => kyc('ann', 'pan', 'ABCPB5678G'), /duplicate key/);
await fails(() => as('bob', `insert into public.viewer_kyc (user_id, name, phone, id_type, id_number) values ('${U.rep}','x y','9876543210','aadhaar','1111')`), /permission denied/);
for (const col of [`phone = '9876543212'`, `id_number = 'ABCPB5678G'`, `dob = '1991-01-01'`]) await fails(() => as('ann', `update public.viewer_kyc set ${col}`), /permission denied/);
for (const who of ['ann', 'ed']) await fails(() => as(who, 'select id_number from public.viewer_kyc'), /permission denied/);
assert.equal((await as('ann', 'select user_id from public.viewer_kyc')).length, 1, 'readers see only their own row');
assert.equal((await as('ed', 'select user_id from public.viewer_kyc')).length, 0);

// an admin decides: nobody else can see the requests or approve them, and nothing uploads before that
const review = (who, whose, ok) => as(who, 'select public.review_viewer_kyc($1,$2)', [U[whose], ok]);
const status = async (who) => (await as(who, 'select status from public.viewer_kyc'))[0]?.status;
await fails(() => start('ann', 'a'), /viewer_video_kyc/);
for (const who of ['ann', 'ed', 'rep']) {
  await fails(() => review(who, 'ann', true), /Only admins/);
  assert.equal((await as(who, 'select * from public.viewer_kyc_requests()')).length, 0);
}
await fails(() => review(null, 'ann', true), /permission denied/);
await fails(() => as('ann', `update public.viewer_kyc set status = 'approved'`), /permission denied/);
await fails(() => as('rep', `insert into public.viewer_kyc (name, phone, id_type, id_number, status) values ('x y','9876543210','aadhaar','1111','approved')`), /permission denied/);
const requests = await as('boss', 'select * from public.viewer_kyc_requests()');
assert.equal((await as('boss', `select dob::text from public.viewer_kyc_requests() where email = 'ann@x.test'`))[0].dob, '1990-02-28');
assert.deepEqual(requests.map((q) => [q.email, q.id_number, q.status]).sort(), [['ann@x.test', 'ABCPE1234F', 'pending'], ['bob@x.test', 'ABCPB5678G', 'pending']]);
await as('ann', 'delete from public.viewer_kyc');
assert.equal(await status('ann'), 'pending', 'a waiting request cannot be removed');
await review('boss', 'ann', false);
assert.equal(await status('ann'), 'rejected');
await fails(() => start('ann', 'a'), /viewer_video_kyc/);
await as('ann', `delete from public.viewer_kyc where status = 'rejected'`);
await kyc('ann', 'pan', 'ABCPE1234F');
assert.equal(await status('ann'), 'pending', 'corrected details wait again');

// the name can be corrected while waiting; an admin approves only what they checked, and then it is locked
const rename = (who, name) => as(who, 'update public.viewer_kyc set name = $1 returning name', [name]);
const nameOf = async (who) => (await db.query('select name from public.viewer_kyc where user_id = $1', [U[who]])).rows[0].name;
const approve = (whose, name, pan) => as('boss', 'select public.review_viewer_kyc($1,true,$2,$3)', [U[whose], name, pan]);
await fails(() => rename(null, 'No One'), /permission denied/);
await fails(() => rename('ann', ' '), /check constraint/);
assert.equal((await rename('ann', 'Ann Corrected')).length, 1);
assert.equal(await nameOf('bob'), 'Bob Test', "nobody else's name changes");
await fails(() => approve('ann', 'Ann Test', 'ABCPE1234F'), /changed or removed/);
await fails(() => approve('ann', 'Ann Corrected', 'ABCPB5678G'), /changed or removed/);
assert.equal(await status('ann'), 'pending');
await rename('ann', 'Ann Test');
await approve('ann', 'Ann Test', 'ABCPE1234F');
assert.equal((await rename('ann', 'Someone Else')).length, 0);
assert.equal(await nameOf('ann'), 'Ann Test', 'a verified name is locked');
await review('boss', 'bob', true); // a dashboard opened before 0008
await as('ann', 'delete from public.viewer_kyc');
assert.equal(await status('ann'), 'approved');
await fails(() => as('boss', 'select public.review_viewer_kyc($1,true)', [U.rep]), /changed or removed/);

// sending
await fails(() => start(null, 'a'), /permission denied/);
assert.equal((await start('ann', 'a'))[0].r, null);
assert.equal((await start('ann', 'b'))[0].r, id('a'), 'restart hands back the old file');
await fails(() => submit('bob', 'b'), /No such upload/);
await fails(() => start('bob', 'b'), /duplicate key/); // cannot claim someone else's file
await submit('ann', 'b');
await fails(() => submit('ann', 'b'), /No such upload/);
await fails(() => start('ann', 'c', '   '), /check constraint/);

// who sees what
const list = 'select id, status from public.viewer_videos';
assert.equal((await as(null, list)).length, 0, 'public cannot see waiting videos');
assert.equal((await as('ann', list)).length, 0);
assert.equal((await as('rep', list)).length, 0, 'reporters do not review');
assert.equal((await as('ed', list)).length, 1);
await fails(() => as('ann', 'select user_id from public.viewer_videos'), /permission denied/);
assert.equal((await as('ann', 'select * from public.viewer_video_senders()')).length, 0);
assert.deepEqual((await as('ed', 'select * from public.viewer_video_senders()'))[0],
  { id: id('b'), email: 'ann@x.test', name: 'Ann Test', phone: '9876543210', id_type: 'pan', id_last4: '234F' });

// readers cannot approve, insert or delete directly
await as('ann', `update public.viewer_videos set status = 'approved'`);
await as('ann', `delete from public.viewer_videos`);
await fails(() => as('ann', `insert into public.viewer_videos (id, title, status) values ('DriveFile_zz','x','approved')`), /permission denied/);
await fails(() => as('ed', `update public.viewer_videos set title = 'x'`), /permission denied/);
assert.equal((await as('ed', list))[0].status, 'pending');

// accept, then remove; reject
await start('bob', 'u');
await fails(() => as('ed', `update public.viewer_videos set status='approved' where id=$1`, [id('u')]), /Only waiting/);
await as('ed', `update public.viewer_videos set status='approved' where id=$1`, [id('b')]);
const pub = await as(null, 'select id, title, published_at from public.viewer_videos');
assert.equal(pub.length, 1); assert.ok(pub[0].published_at);
await fails(() => as('ed', `update public.viewer_videos set status='pending' where id=$1`, [id('b')]), /Delete a published/);
await as('ed', `delete from public.viewer_videos where id=$1`, [id('b')]);
assert.equal((await as(null, list)).length, 0);

// taking the permission away stops the next upload
await review('boss', 'bob', false);
await fails(() => start('bob', 'v'), /viewer_video_kyc/);

// limits: 3 waiting, 10 restarts a day
for (const n of ['1', '2', '3']) { await start('ann', n); await submit('ann', n); }
await fails(() => start('ann', '4'), /viewer_video_limit/);
await as('ed', `delete from public.viewer_videos where id=$1`, [id('1')]);
await start('ann', '4');
for (let i = 0; i < 9; i++) await start('ann', 'r' + i);
await fails(() => start('ann', 'r9'), /viewer_video_limit/);

// deleting an account keeps the video but drops the identity
await db.query('delete from auth.users where id = $1', [U.ann]);
assert.equal((await db.query('select 1 from public.viewer_kyc where user_id = $1', [U.ann])).rows.length, 0, 'KYC is erased too');
assert.equal((await as('ed', 'select * from public.viewer_video_senders()')).filter((r) => r.email === 'ann@x.test').length, 0);

const log = (await db.query(`select actor_name, action, entity from public.audit_log where entity = 'viewer video' order by id`)).rows;
assert.deepEqual(log.map((l) => [l.actor_name, l.action]), [['Ed', 'accepted'], ['Ed', 'removed'], ['Ed', 'rejected']]);
assert.deepEqual((await db.query('select key from public.home_sections order by sort_order')).rows.at(-1), { key: 'viewer_videos' });
console.log('all database checks passed');
