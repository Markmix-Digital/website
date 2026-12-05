# Markmix Digital website

The website for **Markmix Digital**: websites, web apps, online radio, social media and branding from Kumasi, Ghana.

- **Public site:** home, services, work (case studies), pricing, about, contact (quote form), plus extra pages like Privacy and Terms.
- **Dashboard** at `/dashboard`: edit every word, price, project, colour and link on the site, and manage quote requests (leads) from the contact form.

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
