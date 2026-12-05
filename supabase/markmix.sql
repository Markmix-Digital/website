-- ════════════════════════════════════════════════════════════════════════════
-- Markmix Digital website: database tables
--
-- Runs in the SAME Supabase project as lordbismark.me. Run lordbismark.me's
-- supabase/schema.sql first (it creates admins, is_admin() and the "media" bucket),
-- then paste this whole file into Supabase → SQL Editor → Run.
--
-- Safe to run again at any time: it never deletes your data.
-- All Markmix tables start with "mm_" so they never mix with the personal site.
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
  check (key in ('site', 'theme', 'home', 'services', 'pricing', 'process', 'about', 'faq', 'contact', 'work_page'));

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
create index if not exists mm_leads_created_idx on public.mm_leads (created_at desc);
create index if not exists mm_projects_order_idx on public.mm_projects (sort_order, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['mm_settings', 'mm_projects', 'mm_pages', 'mm_leads'] loop
    execute format('drop trigger if exists %1$s_touch on public.%1$s', t);
    execute format('create trigger %1$s_touch before update on public.%1$s for each row execute function public.mm_touch()', t);
  end loop;
end $$;

-- ── Who can do what (Row Level Security) ───────────────────────────────────
-- Everyone: read the site content, published projects and published pages.
-- Admins (public.admins, with 2FA when it's on): everything.
-- Leads: only admins can read them; the website's server saves new ones.
alter table public.mm_settings enable row level security;
alter table public.mm_projects enable row level security;
alter table public.mm_pages    enable row level security;
alter table public.mm_leads    enable row level security;

revoke all on public.mm_settings, public.mm_projects, public.mm_pages, public.mm_leads from anon, authenticated;
grant select on public.mm_settings, public.mm_projects, public.mm_pages to anon, authenticated;
grant insert, update, delete on public.mm_settings, public.mm_projects, public.mm_pages to authenticated;
grant select, update, delete on public.mm_leads to authenticated;
grant all on public.mm_settings, public.mm_projects, public.mm_pages, public.mm_leads to service_role;

drop policy if exists "mm settings read"  on public.mm_settings;
drop policy if exists "mm settings admin" on public.mm_settings;
create policy "mm settings read"  on public.mm_settings for select using (true);
create policy "mm settings admin" on public.mm_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mm projects read"  on public.mm_projects;
drop policy if exists "mm projects admin" on public.mm_projects;
create policy "mm projects read"  on public.mm_projects for select using (published or public.is_admin());
create policy "mm projects admin" on public.mm_projects for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mm pages read"  on public.mm_pages;
drop policy if exists "mm pages admin" on public.mm_pages;
create policy "mm pages read"  on public.mm_pages for select using (published or public.is_admin());
create policy "mm pages admin" on public.mm_pages for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mm leads admin read"   on public.mm_leads;
drop policy if exists "mm leads admin update" on public.mm_leads;
drop policy if exists "mm leads admin delete" on public.mm_leads;
create policy "mm leads admin read"   on public.mm_leads for select to authenticated using (public.is_admin());
create policy "mm leads admin update" on public.mm_leads for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "mm leads admin delete" on public.mm_leads for delete to authenticated using (public.is_admin());

-- Starter content (only added if missing; edit or delete it in the dashboard)
insert into public.mm_projects (slug, title, category, year, summary, tags, link_url, link_label, featured, sort_order) values
  ('lordbismark-me', 'lordbismark.me', 'Website', '2026', 'A fast personal site with its own dashboard: every page, photo and post editable without code.', '{Astro,Supabase,Vercel}', 'https://lordbismark.me', 'Visit site', true, 1),
  ('markmix-radio', 'Markmix Radio', 'Online radio', '2025', 'An online radio station with live streaming and a simple player that works on any phone.', '{Streaming,Web player}', 'https://github.com/Markmix-Digital/radio', 'View project', true, 2),
  ('browser-tools', 'Private browser tools', 'Web app', '2025', 'A password manager, file converter, ZIP tools and age calculator that run entirely on the user''s device.', '{JavaScript,PWA,Privacy}', 'https://lordbismark.me/tools', 'Try the tools', true, 3),
  ('uniche-marketing-app', 'Uniche Marketing App', 'Web app', '2025', 'A marketing app built for a growing brand to manage campaigns and reach customers.', '{Web app,Marketing}', 'https://github.com/Markmix-Digital/Uniche-Marketing-App', 'View project', false, 4)
on conflict (slug) do nothing;

insert into public.mm_pages (slug, title, description, body, noindex, sort_order) values
  ('privacy', 'Privacy policy', 'How Markmix Digital handles your information.', E'## What we collect\n\nWhen you send a quote request we keep your name, contact details and message so we can reply and prepare a proposal.\n\n## How we use it\n\nOnly to talk to you about your project. We never sell or share your details.\n\n## Your choices\n\nEmail us any time to see, change or delete what we hold about you.', false, 90),
  ('terms', 'Terms', 'The basics of working with Markmix Digital.', E'## Quotes\n\nQuotes are valid for 30 days unless stated otherwise.\n\n## Payments\n\nProjects usually start with a deposit, with the balance due on delivery.\n\n## Ownership\n\nOnce paid in full, the website and content we create for you are yours.', false, 91)
on conflict (slug) do nothing;

notify pgrst, 'reload schema';
