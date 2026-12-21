-- ════════════════════════════════════════════════════════════════════════════
-- Markmix Digital website: database tables
--
-- Runs in the SAME Supabase project as lordbismark.me. Run lordbismark.me's
-- supabase/schema.sql first (it creates admins, is_admin() and the "media" bucket),
-- then paste this whole file into Supabase → SQL Editor → Run.
--
-- Safe to run again at any time: it never deletes your data.
-- All Markmix tables start with "mm_" so they never mix with the personal site.
--
-- Who can do what:
--   • Super admin = you (anyone in lordbismark.me's admins table, public.is_admin()).
--     Everything, including Site & footer, Colours, Email settings, Paystack test/live, Admins and the change log.
--   • Markmix admins = people you add in Dashboard → Admins (public.mm_staff).
--     All content (pages, services, work, prices, leads, media…), but not the core settings
--     that could break the whole site. They can't see or touch anything on lordbismark.me.
--   • Every change by anyone is written to the change log (public.mm_audit), which only you can read.
-- ════════════════════════════════════════════════════════════════════════════

-- keep updated_at fresh
create or replace function public.mm_touch()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

-- ── Site content (one row per dashboard section) ───────────────────────────
create table if not exists public.mm_settings (
  key         text primary key,
  value       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);
alter table public.mm_settings drop constraint if exists mm_settings_key_check;
alter table public.mm_settings add constraint mm_settings_key_check
  check (key in ('site', 'theme', 'mail', 'home', 'services', 'pricing', 'process', 'about', 'faq', 'contact', 'work_page', 'case_study', 'tools', 'notfound', 'testimonials', 'share', 'donate', 'payments', 'pdfsuite', 'pdfsuite_tools'));

-- ── Portfolio / case studies ───────────────────────────────────────────────
create table if not exists public.mm_projects (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title        text not null,
  category     text not null default '',
  client       text not null default '',
  year         text not null default '',
  summary      text not null default '',
  body         text not null default '',
  cover_url    text not null default '',
  gallery      text[] not null default '{}',
  tags         text[] not null default '{}',
  link_url     text not null default '',
  link_label   text not null default '',
  featured     boolean not null default false,
  published    boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── Simple pages (Privacy, Terms, anything you add) ────────────────────────
create table if not exists public.mm_pages (
  slug         text primary key check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title        text not null,
  description  text not null default '',
  body         text not null default '',
  published    boolean not null default true,
  noindex      boolean not null default false,
  sort_order   integer not null default 0,
  updated_at   timestamptz not null default now()
);

-- Each project and page also has its own Google and sharing settings.
alter table public.mm_projects add column if not exists seo_title text not null default '';
alter table public.mm_projects add column if not exists seo_description text not null default '';
alter table public.mm_projects add column if not exists noindex boolean not null default false;
alter table public.mm_pages add column if not exists seo_title text not null default '';
alter table public.mm_pages add column if not exists og_image text not null default '';
-- Results shown on a project (e.g. [{"value": "+40%", "label": "more orders"}]).
alter table public.mm_projects add column if not exists results jsonb not null default '[]'::jsonb;

-- ── Quote requests from the contact form ───────────────────────────────────
create table if not exists public.mm_leads (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  company       text not null default '',
  email         text not null,
  phone         text not null default '',
  project_type  text not null default '',
  budget        text not null default '',
  timeline      text not null default '',
  message       text not null default '',
  source        text not null default 'contact',
  status        text not null default 'new' check (status in ('new', 'contacted', 'proposal', 'won', 'lost', 'spam')),
  notes         text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- ── Payment requests (paid online with Paystack: cards and mobile money) ────
create table if not exists public.mm_payments (
  id            uuid primary key default gen_random_uuid(),
  token         text not null unique default replace(gen_random_uuid()::text, '-', ''),   -- the private link: /pay?r=<token>
  reference     text not null unique default 'MMX-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  lead_id       uuid references public.mm_leads (id) on delete set null,
  name          text not null default '',
  email         text not null default '',
  description   text not null default '',
  amount_minor  bigint not null check (amount_minor > 0),  -- in pesewas (GH₵1 = 100)
  currency      text not null default 'GHS',
  status        text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'cancelled')),
  paid_at       timestamptz,
  channel       text not null default '',                  -- card, mobile_money, bank… (from Paystack) or "manual"
  paystack_id   text not null default '',
  note          text not null default '',
  created_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists mm_payments_created_idx on public.mm_payments (created_at desc);

-- ── Donations to Markmix projects (paid on the Donate page with the Paystack popup) ──
create table if not exists public.mm_donations (
  id            uuid primary key default gen_random_uuid(),
  reference     text not null unique default 'MMD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  project       text not null default 'general',             -- which project it supports (a slug from Dashboard → Donations)
  name          text not null default '',
  email         text not null default '',
  message       text not null default '',
  anonymous     boolean not null default false,              -- hide their name on the public "Thank you" list
  amount_minor  bigint not null check (amount_minor > 0),    -- in pesewas (GH₵1 = 100)
  currency      text not null default 'GHS',
  status        text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'abandoned')),
  paid_at       timestamptz,
  channel       text not null default '',                    -- card, mobile_money… (from Paystack) or "manual"
  paystack_id   text not null default '',
  note          text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- Payments made with Paystack's test key are marked, so they never count in your real totals.
alter table public.mm_payments add column if not exists test boolean not null default false;
alter table public.mm_donations add column if not exists test boolean not null default false;
create index if not exists mm_donations_created_idx on public.mm_donations (created_at desc);
create index if not exists mm_donations_paid_idx on public.mm_donations (status, project);

-- ── Markmix admins (added by you in the dashboard) ─────────────────────────
create table if not exists public.mm_staff (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  email       text not null default '',
  name        text not null default '',
  active      boolean not null default true,
  added_by    uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- A Markmix admin, signed in properly (with their 2FA code if they've turned 2FA on).
create or replace function public.mm_is_staff()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.mm_staff s where s.user_id = auth.uid() and s.active)
     and (
       coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
       or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
     );
$$;

-- You (super admin) or a Markmix admin.
create or replace function public.mm_can_edit()
returns boolean language sql stable security definer set search_path = public
as $$ select public.is_admin() or public.mm_is_staff(); $$;

-- 'super', 'admin' or null: what the dashboard shows.
create or replace function public.mm_role()
returns text language sql stable security definer set search_path = public
as $$ select case when public.is_admin() then 'super' when public.mm_is_staff() then 'admin' end; $$;

-- Core settings that only you can change (they could break the whole site).
create or replace function public.mm_core_key(k text)
returns boolean language sql immutable
as $$ select k in ('site', 'theme', 'mail', 'payments'); $$;

revoke all on function public.mm_is_staff(), public.mm_can_edit(), public.mm_role() from public;
grant execute on function public.mm_is_staff(), public.mm_can_edit(), public.mm_role() to anon, authenticated, service_role;
grant execute on function public.mm_core_key(text) to anon, authenticated, service_role;

-- ── Change log: every change by anyone, kept for you ──────────────────────
create table if not exists public.mm_audit (
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        uuid,
  actor_email  text not null default '',
  actor_role   text not null default '',
  action       text not null check (action in ('insert', 'update', 'delete')),
  table_name   text not null,
  row_key      text not null default '',
  row_label    text not null default '',
  old_row      jsonb,
  new_row      jsonb
);
create index if not exists mm_audit_at_idx on public.mm_audit (at desc);
create index if not exists mm_audit_actor_idx on public.mm_audit (actor, at desc);

create or replace function public.mm_audit_trigger()
returns trigger
language plpgsql security definer
set search_path = public, auth
as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  k text;
  lbl text;
  who text := coalesce(auth.jwt() ->> 'email', '');
  role text := coalesce(public.mm_role(), '');
begin
  -- No change in content (e.g. only updated_at moved): nothing to log.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'updated_at') = (to_jsonb(old) - 'updated_at') then
    return new;
  end if;
  k := coalesce(r ->> 'key', r ->> 'slug', r ->> 'id', r ->> 'user_id', '');
  if tg_table_name = 'mm_projects' then k := r ->> 'id'; end if;
  lbl := coalesce(nullif(r ->> 'title', ''), nullif(r ->> 'description', ''), nullif(r ->> 'name', ''), nullif(r ->> 'email', ''), r ->> 'key', k);
  if auth.uid() is null then
    who := case
      when tg_table_name = 'mm_leads' and tg_op = 'INSERT' then 'Website contact form'
      when tg_table_name = 'mm_payments' then 'Paystack (payment)'
      when tg_table_name = 'mm_donations' and tg_op = 'INSERT' then 'Donate page'
      when tg_table_name = 'mm_donations' then 'Paystack (donation)'
      else 'System' end;
  end if;
  insert into public.mm_audit (actor, actor_email, actor_role, action, table_name, row_key, row_label, old_row, new_row)
  values (
    auth.uid(), who, role, lower(tg_op), tg_table_name, k, left(lbl, 200),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

-- Where each lead came from (first visit on this browser): Google, Instagram, a campaign link…
alter table public.mm_leads add column if not exists channel text not null default '';
alter table public.mm_leads add column if not exists landing_page text not null default '';
alter table public.mm_leads add column if not exists referrer text not null default '';
alter table public.mm_leads add column if not exists utm_source text not null default '';
alter table public.mm_leads add column if not exists utm_medium text not null default '';
alter table public.mm_leads add column if not exists utm_campaign text not null default '';
-- Daily reminder emails: when this lead was last included.
alter table public.mm_leads add column if not exists reminded_at timestamptz;

create index if not exists mm_leads_created_idx on public.mm_leads (created_at desc);
create index if not exists mm_projects_order_idx on public.mm_projects (sort_order, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['mm_settings', 'mm_projects', 'mm_pages', 'mm_leads', 'mm_staff', 'mm_payments', 'mm_donations'] loop
    execute format('drop trigger if exists %1$s_touch on public.%1$s', t);
    execute format('create trigger %1$s_touch before update on public.%1$s for each row execute function public.mm_touch()', t);
    execute format('drop trigger if exists %1$s_audit on public.%1$s', t);
    execute format('create trigger %1$s_audit after insert or update or delete on public.%1$s for each row execute function public.mm_audit_trigger()', t);
  end loop;
end $$;

-- ── Who can do what (Row Level Security) ───────────────────────────────────
-- Everyone: read the site content, published projects and published pages.
-- You and Markmix admins: edit content and leads. Core settings (site, theme, mail): only you.
-- Leads: only you and Markmix admins can read them; the website's server saves new ones.
alter table public.mm_settings enable row level security;
alter table public.mm_projects enable row level security;
alter table public.mm_pages    enable row level security;
alter table public.mm_leads    enable row level security;
alter table public.mm_staff    enable row level security;
alter table public.mm_audit    enable row level security;
alter table public.mm_payments enable row level security;
alter table public.mm_donations enable row level security;

revoke all on public.mm_settings, public.mm_projects, public.mm_pages, public.mm_leads, public.mm_staff, public.mm_audit, public.mm_payments, public.mm_donations from anon, authenticated;
grant select on public.mm_settings, public.mm_projects, public.mm_pages to anon, authenticated;
grant insert, update, delete on public.mm_settings, public.mm_projects, public.mm_pages to authenticated;
grant select, update, delete on public.mm_leads to authenticated;
grant select, insert, update, delete on public.mm_staff to authenticated;
grant select on public.mm_audit to authenticated;
grant select, insert, update, delete on public.mm_payments to authenticated;
grant select, insert, update, delete on public.mm_donations to authenticated;
grant all on public.mm_settings, public.mm_projects, public.mm_pages, public.mm_leads, public.mm_staff, public.mm_audit, public.mm_payments, public.mm_donations to service_role;

drop policy if exists "mm settings read"  on public.mm_settings;
drop policy if exists "mm settings admin" on public.mm_settings;
drop policy if exists "mm settings edit"  on public.mm_settings;
create policy "mm settings read" on public.mm_settings for select using (true);
create policy "mm settings edit" on public.mm_settings for all to authenticated
  using (public.is_admin() or (public.mm_is_staff() and not public.mm_core_key(key)))
  with check (public.is_admin() or (public.mm_is_staff() and not public.mm_core_key(key)));

drop policy if exists "mm projects read"  on public.mm_projects;
drop policy if exists "mm projects admin" on public.mm_projects;
drop policy if exists "mm projects edit"  on public.mm_projects;
create policy "mm projects read" on public.mm_projects for select using (published or public.mm_can_edit());
create policy "mm projects edit" on public.mm_projects for all to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());

drop policy if exists "mm pages read"  on public.mm_pages;
drop policy if exists "mm pages admin" on public.mm_pages;
drop policy if exists "mm pages edit"  on public.mm_pages;
create policy "mm pages read" on public.mm_pages for select using (published or public.mm_can_edit());
create policy "mm pages edit" on public.mm_pages for all to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());

drop policy if exists "mm leads admin read"   on public.mm_leads;
drop policy if exists "mm leads admin update" on public.mm_leads;
drop policy if exists "mm leads admin delete" on public.mm_leads;
create policy "mm leads admin read"   on public.mm_leads for select to authenticated using (public.mm_can_edit());
create policy "mm leads admin update" on public.mm_leads for update to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());
create policy "mm leads admin delete" on public.mm_leads for delete to authenticated using (public.mm_can_edit());

-- Payments: you and Markmix admins. The public pay page reads its one payment on the server (by its private link).
drop policy if exists "mm payments edit" on public.mm_payments;
create policy "mm payments edit" on public.mm_payments for all to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());

-- Donations: you and Markmix admins. The Donate page saves and confirms them on the server only,
-- and the public "thank you" list and totals are read there too (names only, never emails).
drop policy if exists "mm donations edit" on public.mm_donations;
create policy "mm donations edit" on public.mm_donations for all to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());

-- Admins list: you manage it; each Markmix admin can see (not change) their own entry.
drop policy if exists "mm staff super" on public.mm_staff;
drop policy if exists "mm staff self"  on public.mm_staff;
create policy "mm staff super" on public.mm_staff for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "mm staff self"  on public.mm_staff for select to authenticated using (user_id = auth.uid());

-- Change log: only you can read it. Nobody can edit or delete it (it's written by the database itself).
drop policy if exists "mm audit super read" on public.mm_audit;
create policy "mm audit super read" on public.mm_audit for select to authenticated using (public.is_admin());

-- Media: Markmix admins can upload and manage files in the "markmix/" folder of the media bucket only.
do $$
begin
  execute 'drop policy if exists "mm media staff insert" on storage.objects';
  execute 'create policy "mm media staff insert" on storage.objects for insert to authenticated with check (bucket_id = ''media'' and name like ''markmix/%'' and public.mm_is_staff())';
  execute 'drop policy if exists "mm media staff update" on storage.objects';
  execute 'create policy "mm media staff update" on storage.objects for update to authenticated using (bucket_id = ''media'' and name like ''markmix/%'' and public.mm_is_staff()) with check (bucket_id = ''media'' and name like ''markmix/%'' and public.mm_is_staff())';
  execute 'drop policy if exists "mm media staff delete" on storage.objects';
  execute 'create policy "mm media staff delete" on storage.objects for delete to authenticated using (bucket_id = ''media'' and name like ''markmix/%'' and public.mm_is_staff())';
exception when others then
  raise warning 'Markmix media permissions skipped: %', sqlerrm;
end
$$;

-- ── Dashboard previews: unsaved changes, read only while drawing a /preview/… page ──
create table if not exists public.mm_drafts (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.mm_drafts enable row level security;
drop policy if exists "mm drafts edit" on public.mm_drafts;
create policy "mm drafts edit" on public.mm_drafts for all to authenticated using (public.mm_can_edit()) with check (public.mm_can_edit());
revoke all on public.mm_drafts from anon;
grant select, insert, update, delete on public.mm_drafts to authenticated;
grant all on public.mm_drafts to service_role;

-- ── Visitor stats: one row per page, day and where visitors came from (no cookies, no personal data) ──
create table if not exists public.mm_page_views (
  day      date not null,
  path     text not null,
  referrer text not null default '',
  views    integer not null default 0,
  primary key (day, path, referrer)
);
alter table public.mm_page_views enable row level security;
drop policy if exists "mm views read" on public.mm_page_views;
create policy "mm views read" on public.mm_page_views for select to authenticated using (public.mm_can_edit());
revoke all on public.mm_page_views from anon, authenticated;
grant select on public.mm_page_views to authenticated;
grant all on public.mm_page_views to service_role;
create or replace function public.mm_track_view(p_path text, p_referrer text)
returns void language sql security definer set search_path = public as $$
  insert into public.mm_page_views (day, path, referrer, views)
  values (current_date, left(p_path, 200), left(coalesce(p_referrer, ''), 120), 1)
  on conflict (day, path, referrer) do update set views = public.mm_page_views.views + 1;
$$;
revoke all on function public.mm_track_view(text, text) from public, anon, authenticated;
grant execute on function public.mm_track_view(text, text) to service_role;

-- Starter content (only added if missing; edit or delete it in the dashboard)
insert into public.mm_projects (slug, title, category, year, summary, tags, link_url, link_label, featured, sort_order) values
  ('lordbismark-me', 'lordbismark.me', 'Website', '2026', 'A fast personal site with its own dashboard: every page, photo and post editable without code.', '{Astro,Supabase,Vercel}', 'https://lordbismark.me', 'Visit site', true, 1),
  ('browser-tools', 'Private browser tools', 'Web app', '2025', 'A file converter, QR code generator, ZIP tools and age calculator that run entirely on the user''s device.', '{JavaScript,PWA,Privacy}', '/tools', 'Try the tools', true, 3),
  ('uniche-marketing-app', 'Uniche Marketing App', 'Web app', '2025', 'A marketing app built for a growing brand to manage campaigns and reach customers.', '{Web app,Marketing}', 'https://github.com/Markmix-Digital/Uniche-Marketing-App', 'View project', false, 4)
on conflict (slug) do nothing;

insert into public.mm_pages (slug, title, description, body, noindex, sort_order) values
  ('privacy', 'Privacy policy', 'How Markmix Digital handles your information.', E'## What we collect\n\nWhen you send a quote request we keep your name, contact details and message so we can reply and prepare a proposal.\n\n## How we use it\n\nOnly to talk to you about your project. We never sell or share your details.\n\n## Your choices\n\nEmail us any time to see, change or delete what we hold about you.', false, 90),
  ('terms', 'Terms', 'The basics of working with Markmix Digital.', E'## Quotes\n\nQuotes are valid for 30 days unless stated otherwise.\n\n## Payments\n\nProjects usually start with a deposit, with the balance due on delivery.\n\n## Ownership\n\nOnce paid in full, the website and content we create for you are yours.', false, 91)
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
