# Markmix Digital website

The website for **Markmix Digital**: websites, web apps and branding from an online agency in Ghana.

- **Public site:** home, services, work (case studies), pricing, about, contact (quote form), plus extra pages like Privacy and Terms.
- **Dashboard** at `/dashboard`: edit every word, price, project, colour and link on the site, and manage quote requests (leads) from the contact form.
  - **Super admin** (the owner): everything, including core settings, email, admins and the change log with undo. Also available inside ctrl.lordbismark.me at `/md` (the dashboard is packaged by `vite.embed.config.mjs` into `/embed/md.js`).
  - **Admins** (added in Dashboard → Admins): all content, but not the core settings; every change is logged.

Built with [Astro](https://astro.build) on [Vercel](https://vercel.com), with [Supabase](https://supabase.com) for the database, sign-in and image storage. It shares the Supabase project with lordbismark.me; every Markmix table starts with `mm_`.

## Set it up

See **[SETUP.md](SETUP.md)**. It takes about 15 minutes.

## Develop

```bash
npm install
cp .env.example .env   # fill in the Supabase keys
npm run dev            # http://localhost:4321
npm test               # database permission checks
npx astro check        # type check
```

Without Supabase keys the site still runs, showing the built-in content from `src/content/defaults.ts`.

## Where things are

| What | Where |
| --- | --- |
| Built-in content (used until you save in the dashboard) | `src/content/defaults.ts` |
| Pages | `src/pages/` |
| Homepage sections | `src/components/blocks/` |
| Dashboard | `src/components/admin/` |
| Database tables and permissions | `supabase/markmix.sql` |
| Quote form handler | `src/pages/api/quote.ts` |
| Donate page and donations | `src/pages/donate.astro`, `src/lib/donations.ts`, `src/pages/api/donate/`, `src/components/admin/Donations.tsx` |
| Admins, roles and the change log | `supabase/markmix.sql`, `src/components/admin/Admins.tsx`, `ChangeLog.tsx` |
| Dashboard packaged for ctrl.lordbismark.me/md | `src/embed/md.tsx`, `vite.embed.config.mjs` |
