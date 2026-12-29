# Markmix Digital website

The website for **Markmix Digital**: websites, web apps and branding from an online digital agency founded in Ghana in 2023, working with clients anywhere. Live at **[markmix-digital.vercel.app](https://markmix-digital.vercel.app)**.

- **Public site:** home, services, work (case studies), pricing, free tools, about, contact (quote form), donate, plus pages like Privacy and Terms.
- **Free tools** at `/tools`: QR code generator, file converter, ZIP creator and extractor, age calculator. They run in the browser and upload nothing. The page also links Markmix's bigger products: [Markmix PDF Suite](https://markmixpdf.vercel.app) and [MXPass](https://mxpass.vercel.app).
- **Payments with Paystack:** private payment links (`/pay`), deposit links sent from a quote request, invoice and proposal PDFs, and donations with project goals and an overall progress bar.
- **Dashboard** at `/dashboard`: edit every word, price, project, colour and link on the site; manage quote requests (leads), payments and donations; set the PDF Suite's landing page; see visitor numbers. Unsaved changes can be previewed before publishing.
  - **Super admin** (the owner): everything, including core settings, email, admins and the change log with undo. Also available inside ctrl.lordbismark.me at `/md` (the dashboard is packaged by `vite.embed.config.mjs` into `/embed/md.js`).
  - **Admins** (added in Dashboard → Admins): all content, but not the core settings. Every change is logged.
- **Emails** (through Resend): a morning reminder about quote requests still marked New after 2 days and payment links unpaid after a week, and a Monday summary of the week's leads, payments and admin changes. Both can be switched off in Dashboard → Email.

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
npm run build          # builds the embedded dashboard, then the site
```

Without Supabase keys the site still runs, showing the built-in content from `src/content/defaults.ts`. With the keys set, if the database can't be read, pages fall back to the last content they read, and a build stops instead of publishing the built-in text over your edits.

## Where things are

| What | Where |
| --- | --- |
| Built-in content (used until you save in the dashboard) | `src/content/defaults.ts` |
| Pages | `src/pages/` |
| Homepage sections | `src/components/blocks/` |
| Dashboard | `src/components/admin/` |
| Database tables and permissions | `supabase/markmix.sql` |
| Quote form handler | `src/pages/api/quote.ts` |
| Payment links, deposits and Paystack | `src/pages/pay.astro`, `src/pages/api/pay/`, `src/pages/api/payments/`, `src/pages/api/paystack.ts`, `src/components/admin/Payments.tsx` |
| Invoice and proposal PDFs | `src/pages/api/docs/` |
| Donate page and donations | `src/pages/donate.astro`, `src/lib/donations.ts`, `src/pages/api/donate/`, `src/components/admin/Donations.tsx` |
| Free tools | `src/pages/tools/` |
| PDF Suite landing page settings (read by markmixpdf.vercel.app and its apps) | `src/pages/api/pdf-suite.ts`, `src/components/admin/PdfSuiteTools.tsx` |
| Link previews (share cards) | `src/pages/api/og.ts`, `src/pages/api/share-image.ts`, `src/components/admin/SharePreviews.tsx` |
| Reminder and weekly emails | `src/pages/api/cron/`, `.github/workflows/scheduled.yml` |
| Admins, roles and the change log | `supabase/markmix.sql`, `src/components/admin/Admins.tsx`, `ChangeLog.tsx`, `src/pages/api/staff.ts` |
| Dashboard packaged for ctrl.lordbismark.me/md | `src/embed/md.tsx`, `vite.embed.config.mjs` |
| Checks on every pull request, hourly uptime check, cache warm-up | `.github/workflows/` |
