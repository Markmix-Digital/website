// Checks supabase/markmix.sql in a throwaway Postgres (PGlite): the script runs cleanly (twice),
// visitors only see published content, and nobody but an admin can read or change leads.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
// Minimal stand-ins for what Supabase and lordbismark.me's schema.sql already provide.
await db.exec(`
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create table public.admins (user_id uuid primary key);
  create function public.is_admin() returns boolean language sql stable security definer as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
  grant execute on function public.is_admin() to anon, authenticated;
  grant usage on schema public to anon, authenticated, service_role;
  insert into public.admins values ('11111111-1111-1111-1111-111111111111');
`);
const sql = readFileSync(new URL('../supabase/markmix.sql', import.meta.url), 'utf8').replace(/^\s*notify pgrst.*$/gim, '');
await db.exec(sql);
await db.exec(sql); // safe to run again
let n = 0;
const ok = (name) => console.log(`✓ ${++n}. ${name}`);
ok('markmix.sql runs, and runs again without errors');

async function as(role, uid, fn) {
  await db.exec(`set role ${role}; select set_config('test.uid', '${uid ?? ''}', false);`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
const fails = async (p) => { try { await p; return false; } catch { return true; } };
const ADMIN = '11111111-1111-1111-1111-111111111111';
const STRANGER = '22222222-2222-2222-2222-222222222222';

await db.exec(`insert into mm_projects (slug, title, published) values ('secret-draft', 'Draft', false) on conflict do nothing;
  insert into mm_leads (name, email, message) values ('Ama', 'ama@example.com', 'Need a website please');`);

await as('anon', null, async () => {
  const { rows } = await db.query(`select slug from mm_projects`);
  assert.ok(rows.length >= 4, 'seeded projects visible');
  assert.ok(!rows.some((r) => r.slug === 'secret-draft'), 'hidden project not visible');
  assert.ok((await db.query(`select 1 from mm_pages where slug = 'privacy'`)).rows.length === 1);
  const leads = await db.query(`select * from mm_leads`).catch(() => ({ rows: [] }));
  assert.equal(leads.rows.length, 0);
  assert.ok(await fails(db.query(`insert into mm_leads (name, email, message) values ('x','x@x.co','spam spam')`)));
  assert.ok(await fails(db.query(`insert into mm_settings (key, value) values ('site', '{}')`)));
  const upd = await db.query(`update mm_projects set title = 'hacked' returning id`).catch(() => ({ rows: [] }));
  assert.equal(upd.rows.length, 0);
});
ok('visitors see published projects and pages only, and cannot read leads or change anything');

await as('authenticated', STRANGER, async () => {
  assert.equal((await db.query(`select * from mm_leads`)).rows.length, 0);
  assert.ok(await fails(db.query(`insert into mm_projects (slug, title) values ('nope', 'Nope')`)));
});
ok('a signed-in non-admin cannot read leads or add projects');

await as('authenticated', ADMIN, async () => {
  assert.equal((await db.query(`select * from mm_leads`)).rows.length, 1);
  await db.query(`update mm_leads set status = 'won', notes = 'Signed' where email = 'ama@example.com'`);
  await db.query(`insert into mm_settings (key, value) values ('site', '{"name":"Markmix"}') on conflict (key) do update set value = excluded.value`);
  assert.ok((await db.query(`select 1 from mm_projects where slug = 'secret-draft'`)).rows.length === 1, 'admin sees hidden projects');
  assert.ok(await fails(db.query(`insert into mm_projects (slug, title) values ('Bad Slug!', 'x')`)), 'slug check');
  assert.ok(await fails(db.query(`update mm_leads set status = 'maybe'`)), 'status check');
  assert.ok(await fails(db.query(`insert into mm_settings (key, value) values ('random', '{}')`)), 'settings key check');
});
ok('the admin can manage leads, settings and hidden projects; bad values are rejected');

const t = (await db.query(`select updated_at > created_at as touched from mm_leads where email = 'ama@example.com'`)).rows[0];
assert.ok(t.touched !== false);
ok('updated_at is maintained');
console.log(`\nAll ${n} checks passed.`);
