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
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
  create table auth.users (id uuid primary key, email text);
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
  grant usage on schema auth to anon, authenticated, service_role;
  grant select on auth.mfa_factors to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
  create schema storage; grant usage on schema storage to anon, authenticated; create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  insert into auth.users values ('11111111-1111-1111-1111-111111111111', 'me@example.com'), ('33333333-3333-3333-3333-333333333333', 'editor@example.com'), ('22222222-2222-2222-2222-222222222222', 'stranger@example.com');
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

async function as(role, uid, fn, jwt = {}) {
  await db.exec(`set role ${role}; select set_config('test.uid', '${uid ?? ''}', false); select set_config('test.jwt', '${JSON.stringify(jwt)}', false);`);
  try { return await fn(); } finally { await db.exec('reset role;'); }
}
const fails = async (p) => { try { await p; return false; } catch { return true; } };
const ADMIN = '11111111-1111-1111-1111-111111111111';
const STRANGER = '22222222-2222-2222-2222-222222222222';

await db.exec(`insert into mm_projects (slug, title, published) values ('secret-draft', 'Draft', false) on conflict do nothing;
  insert into mm_leads (name, email, message) values ('Ama', 'ama@example.com', 'Need a website please');`);

await as('anon', null, async () => {
  const { rows } = await db.query(`select slug from mm_projects`);
  assert.ok(rows.length >= 3, 'seeded projects visible');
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

// ── Markmix admins (staff) ──
const EDITOR = '33333333-3333-3333-3333-333333333333';
await as('authenticated', ADMIN, () => db.query(`insert into mm_staff (user_id, email, name) values ($1, 'editor@example.com', 'Ed')`, [EDITOR]));
await as('authenticated', EDITOR, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, 'admin');
  assert.equal((await db.query(`select * from mm_leads`)).rows.length, 1, 'admin sees leads');
  await db.query(`insert into mm_projects (slug, title) values ('by-editor', 'Editor project')`);
  await db.query(`insert into mm_settings (key, value) values ('services', '{"title":"Edited"}') on conflict (key) do update set value = excluded.value`);
  await db.query(`insert into storage.objects (bucket_id, name) values ('media', 'markmix/photo.png')`);
  assert.ok(await fails(db.query(`insert into storage.objects (bucket_id, name) values ('media', 'lordbismark/photo.png')`)), 'only the markmix/ folder');
  for (const key of ['site', 'theme', 'mail']) {
    assert.ok(await fails(db.query(`insert into mm_settings (key, value) values ($1, '{}') on conflict (key) do update set value = excluded.value`, [key])), `core key ${key} blocked`);
  }
  const upd = await db.query(`update mm_settings set value = '{"name":"Hacked"}' where key = 'site' returning key`).catch(() => ({ rows: [] }));
  assert.equal(upd.rows.length, 0, 'cannot change site settings');
  assert.equal((await db.query(`select * from mm_audit`).catch(() => ({ rows: [] }))).rows.length, 0, 'cannot read the change log');
  assert.ok(await fails(db.query(`insert into mm_staff (user_id, email) values ($1, 'x')`, [STRANGER])), 'cannot add admins');
  assert.equal((await db.query(`select * from mm_staff`)).rows.length, 1, 'sees only own entry');
}, { email: 'editor@example.com', aal: 'aal1' });
ok('a Markmix admin can edit content, leads and markmix/ media, but not core settings, admins or the change log');

await db.exec(`insert into auth.mfa_factors (user_id, status) values ('${EDITOR}', 'verified')`);
await as('authenticated', EDITOR, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, null);
  assert.equal((await db.query(`select * from mm_leads`)).rows.length, 0);
}, { aal: 'aal1' });
await as('authenticated', EDITOR, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, 'admin');
}, { aal: 'aal2' });
ok('a Markmix admin with 2FA on must enter their code first');

await as('authenticated', ADMIN, () => db.query(`update mm_staff set active = false where user_id = $1`, [EDITOR]));
await as('authenticated', EDITOR, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, null);
  assert.ok(await fails(db.query(`insert into mm_projects (slug, title) values ('after-removal', 'x')`)));
}, { aal: 'aal2' });
ok('switching an admin off takes their access away immediately');

await as('authenticated', ADMIN, async () => {
  const log = (await db.query(`select actor_email, actor_role, action, table_name, row_label from mm_audit order by id`)).rows;
  const byEditor = log.filter((l) => l.actor_email === 'editor@example.com');
  assert.ok(byEditor.some((l) => l.table_name === 'mm_projects' && l.action === 'insert' && l.row_label === 'Editor project'));
  assert.ok(byEditor.some((l) => l.table_name === 'mm_settings' && l.row_label === 'services' && l.actor_role === 'admin'));
  assert.ok(log.some((l) => l.actor_email === 'Website contact form' || l.actor_email === 'System'));
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, 'super');
  assert.ok(await fails(db.query(`delete from mm_audit`)), 'log cannot be deleted');
}, { email: 'me@example.com' });
await as('authenticated', STRANGER, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, null);
  assert.ok(await fails(db.query(`insert into storage.objects (bucket_id, name) values ('media', 'markmix/x.png')`)));
});
ok('every change is logged with who made it; only you can read the log; strangers get nothing');

// ── Payments, lead sources, results, testimonials ──
await as('authenticated', ADMIN, async () => {
  await db.query(`insert into mm_payments (name, email, description, amount_minor) values ('Ama', 'ama@example.com', 'Website deposit', 150000)`);
  await db.query(`insert into mm_settings (key, value) values ('testimonials', '{"items":[]}') on conflict (key) do update set value = excluded.value`);
  await db.query(`update mm_leads set channel = 'Google', utm_campaign = 'dec' where email = 'ama@example.com'`);
  await db.query(`update mm_projects set results = '[{"value":"+40%","label":"orders"}]' where slug = 'secret-draft'`);
  const p = (await db.query(`select token, reference, status from mm_payments`)).rows[0];
  assert.match(p.token, /^[a-f0-9]{32}$/); assert.match(p.reference, /^MMX-[A-F0-9]{10}$/); assert.equal(p.status, 'pending');
  assert.ok(await fails(db.query(`insert into mm_payments (description, amount_minor) values ('x', 0)`)), 'amount must be positive');
  assert.ok(await fails(db.query(`update mm_payments set status = 'maybe'`)), 'status check');
  assert.ok((await db.query(`select 1 from mm_audit where table_name = 'mm_payments'`)).rows.length === 1, 'payments are logged');
}, { email: 'me@example.com' });
await as('anon', null, async () => {
  const r = await db.query(`select * from mm_payments`).catch(() => ({ rows: [] }));
  assert.equal(r.rows.length, 0, 'visitors cannot list payments');
  assert.ok(await fails(db.query(`update mm_payments set status = 'paid'`).then((x) => { if (!x.affectedRows) throw new Error('none'); })), 'visitors cannot mark paid');
});
await as('authenticated', STRANGER, async () => {
  assert.equal((await db.query(`select * from mm_payments`)).rows.length, 0, 'signed-in strangers see no payments');
});
ok('payments: only you and your admins can see or change them; every change is logged; amounts and statuses are checked');

// ── Donations ──
await db.exec(`set role service_role; insert into mm_donations (project, name, email, amount_minor) values ('markmix-pdf-suite', 'Kofi', 'kofi@example.com', 2000); reset role;`);
await as('anon', null, async () => {
  assert.equal((await db.query(`select * from mm_donations`).catch(() => ({ rows: [] }))).rows.length, 0, 'visitors cannot list donations');
  assert.ok(await fails(db.query(`insert into mm_donations (amount_minor) values (100)`)), 'visitors cannot add donations directly');
});
await as('authenticated', STRANGER, async () => {
  assert.equal((await db.query(`select * from mm_donations`)).rows.length, 0, 'signed-in strangers see no donations');
  assert.ok(await fails(db.query(`insert into mm_donations (amount_minor) values (100)`)), 'strangers cannot add donations');
});
await as('authenticated', ADMIN, async () => {
  const d = (await db.query(`select reference, status from mm_donations`)).rows[0];
  assert.match(d.reference, /^MMD-[A-F0-9]{12}$/); assert.equal(d.status, 'pending');
  await db.query(`update mm_donations set status = 'paid', paid_at = now(), channel = 'manual'`);
  assert.ok(await fails(db.query(`insert into mm_donations (amount_minor) values (0)`)), 'amount must be positive');
  assert.ok(await fails(db.query(`update mm_donations set status = 'maybe'`)), 'status check');
  await db.query(`insert into mm_settings (key, value) values ('donate', '{"enabled":true}') on conflict (key) do update set value = excluded.value`);
  assert.ok((await db.query(`select 1 from mm_audit where table_name = 'mm_donations'`)).rows.length >= 2, 'donations are logged');
}, { email: 'me@example.com' });
await as('authenticated', ADMIN, () => db.query(`update mm_staff set active = true where user_id = $1`, [EDITOR]));
await as('authenticated', EDITOR, async () => {
  assert.equal((await db.query(`select public.mm_role() as r`)).rows[0].r, 'admin');
  await db.query(`insert into mm_settings (key, value) values ('donate', '{"enabled":true}') on conflict (key) do update set value = excluded.value`);
  assert.ok(await fails(db.query(`insert into mm_settings (key, value) values ('payments', '{"mode":"live"}') on conflict (key) do update set value = excluded.value`)), 'admins cannot switch Paystack to live');
}, { aal: 'aal2' });
await as('authenticated', ADMIN, async () => {
  await db.query(`insert into mm_settings (key, value) values ('payments', '{"mode":"live"}') on conflict (key) do update set value = excluded.value`);
  assert.equal((await db.query(`select test from mm_donations limit 1`)).rows[0].test, false, 'donations are real money unless marked test');
}, { email: 'me@example.com' });
ok('donations: saved by the server, seen and changed only by you and your admins; every change is logged');

const t = (await db.query(`select updated_at > created_at as touched from mm_leads where email = 'ama@example.com'`)).rows[0];
assert.ok(t.touched !== false);
ok('updated_at is maintained');

// Previews and visitor stats
await as('authenticated', ADMIN, async () => {
  await db.query(`insert into mm_drafts (key, value) values ('settings:home', '{"title":"Draft"}')`);
  assert.equal((await db.query(`select * from mm_drafts`)).rows.length, 1, 'admins keep preview drafts');
}, { email: 'me@example.com' });
await db.exec(`select public.mm_track_view('/pricing', 'google.com'); select public.mm_track_view('/pricing', 'google.com');`);
assert.equal((await db.query(`select views from mm_page_views where path = '/pricing'`)).rows[0].views, 2, 'views add up per page and day');
await as('anon', null, async () => {
  assert.equal((await db.query(`select * from mm_drafts`).catch(() => ({ rows: [] }))).rows.length, 0, 'visitors cannot read drafts');
  assert.equal((await db.query(`select * from mm_page_views`).catch(() => ({ rows: [] }))).rows.length, 0, 'visitors cannot read stats');
  assert.ok(await fails(db.query(`select public.mm_track_view('/x', '')`)), 'visitors cannot call the counter directly');
});
await as('authenticated', STRANGER, async () => {
  assert.equal((await db.query(`select * from mm_drafts`)).rows.length, 0, 'signed-in strangers see no drafts');
  assert.equal((await db.query(`select * from mm_page_views`)).rows.length, 0, 'signed-in strangers see no stats');
  assert.ok(await fails(db.query(`insert into mm_drafts (key, value) values ('x', '{}')`)), 'strangers cannot write drafts');
});
await as('authenticated', ADMIN, async () => {
  assert.equal((await db.query(`select * from mm_page_views`)).rows.length, 1, 'admins see the stats');
}, { email: 'me@example.com' });
ok('preview drafts and visitor stats: only you and your admins can see them; the counter only runs on the server');
console.log(`\nAll ${n} checks passed.`);
