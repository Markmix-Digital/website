# Setting up the Markmix Digital website

This site shares the **same Supabase project as lordbismark.me**, so your dashboard login, two-factor and GitHub sign-in all work here too. Nothing in lordbismark.me's data is changed.

## 1. Add the Markmix tables (2 minutes)

1. Open [Supabase](https://supabase.com/dashboard) → your lordbismark.me project → **SQL Editor** → **New query**.
2. Paste everything from [`supabase/markmix.sql`](supabase/markmix.sql) and click **Run**.

It creates the Markmix tables (settings, projects, pages, leads, admins and the change log) with the right permissions, and adds starter projects plus Privacy and Terms pages. It's safe to run again later; it never deletes anything. **Run it again whenever this repo's `markmix.sql` changes** (each pull request says so).

## 2. Put the site on Vercel (5 minutes)

1. In [Vercel](https://vercel.com/new), click **Add New → Project** and import **Markmix-Digital/website**.
2. Name the project **markmix-digital** (that gives you `markmix-digital.vercel.app`).
3. Under **Environment Variables**, add (copy the Supabase and Resend values from your lordbismark.me Vercel project):

   | Name | Value |
   | --- | --- |
   | `PUBLIC_SUPABASE_URL` | same as lordbismark.me |
   | `PUBLIC_SUPABASE_ANON_KEY` | same as lordbismark.me |
   | `SUPABASE_SERVICE_ROLE_KEY` | same as lordbismark.me |
   | `RESEND_API_KEY` | same as lordbismark.me |
   | `CONTACT_TO_EMAIL` | the inbox that should get quote requests |
   | `CONTACT_FROM_EMAIL` | `Markmix Digital <hello@lordbismark.me>` (any address on a domain verified in Resend) |
   | `ISR_BYPASS_TOKEN` | any random 32+ character string (makes **Publish** instant) |
   | `PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | optional: same as lordbismark.me, after adding the Vercel address to that Turnstile widget's hostnames |
   | `PUBLIC_GITHUB_LOGIN` | optional: `onebismark` for "Continue with GitHub" |
   | `ADMIN_ORIGINS` | optional: sites allowed to run the dashboard from elsewhere. Default `https://ctrl.lordbismark.me,https://lordbismark.me` |
   | `PAYSTACK_TEST_SECRET_KEY` | optional: Paystack test key `sk_test_…` (see **Payments** below) |
   | `PAYSTACK_LIVE_SECRET_KEY` | optional: Paystack live key `sk_live_…`. Switch between them in the dashboard, no redeploy |
   | `CRON_SECRET` | optional: any random 32+ character string; turns on the daily reminders and weekly summary (see **Emails on a schedule**) |

   The email settings can also be changed later in **Dashboard → Email** (anything left blank there uses these Vercel values).

4. Click **Deploy**.

## 3. Let the dashboard sign you in (1 minute)

In Supabase → **Authentication → URL Configuration → Redirect URLs**, add:

```
https://markmix-digital.vercel.app/**
```

(Keep the lordbismark.me entries.) This is needed for password-reset emails and GitHub sign-in to come back to this site.

## 4. Check it

- Open `https://markmix-digital.vercel.app/api/health`. Everything should say `"ok": true`.
- Open `https://markmix-digital.vercel.app/dashboard` and sign in with your lordbismark.me dashboard account.
- Send yourself a test request from `/contact`. It should appear under **Leads** and in your inbox.

## 5. Your two dashboards

- **You (super admin):** open **ctrl.lordbismark.me/md**. It's the full Markmix dashboard inside your lordbismark.me dashboard, with a switch at the top of the menu to go back and forth. No second sign-in. You can also use `markmix-digital.vercel.app/dashboard` with the same account.
- **Your admins:** add people in **Dashboard → Admins** (name + email). They get an invite email, choose a password and sign in at **markmix-digital.vercel.app/dashboard**. They can edit all the content, projects, pages, media and leads, but not Site & footer, Colours, Email, Admins or the change log, and they never see lordbismark.me.
- **Change log:** every change by anyone is in **Dashboard → Change log** (only you can see it), with before/after values and an **Undo** button. Nothing needs your approval.
- Invite emails come from Supabase (Authentication → Emails), the same as password resets.

## 6. Fill in your details

In the dashboard:

- **Site & footer:** email, WhatsApp number (0244 123 456 or +233… both work), phone and social links. The green **WhatsApp** button on every page uses this number; switch it off or change its first message there too.
- **Site & footer → Where you work, for Google:** who you serve (e.g. *Worldwide*) and your country. Leave the office address blank: Markmix is an online agency, and the site tells Google exactly that.
- **Pricing:** real prices (blank prices show "Custom quote").
- **Work:** add cover images and the full story for each project.
- **About:** your photo and story.
- **Work → each project → Results:** up to 6 numbers (“+40% / online orders in 3 months”). They show on the project page and its card.
- **Testimonials:** quotes from clients. Only quotes with **Client said yes to showing this** ticked appear on the site; link a quote to a project to show it on that project's page too.

## Emails and PDFs

- **Every email** the site sends (quote replies, payment links, receipts, reminders, summaries) now goes out in a branded layout: mx logo, clean card, details tables and a blue **Pay securely** button. A plain-text copy is included for mail apps that prefer it. Your wording still comes from the dashboard (Contact page and Email settings).
- **Proposal PDF:** Leads → open a lead → pick the package → **Proposal PDF**. A branded proposal with their request, the package, scope, price, founding-client discount, deposit, instalments, your terms and a pay button. On a phone it opens the share sheet (send straight to WhatsApp); on a computer it downloads. It reuses (or makes) the deposit payment link, so the client can pay from the PDF.
- **Invoice / receipt PDF:** Payments → **Invoice PDF** (becomes **Receipt PDF** once paid). The same PDF is linked in the payment email, on the payment page and in the receipt email.

## Getting ready for clients

**Dashboard → Overview → Get ready for clients** lists what's still missing (contact email, WhatsApp, social profiles, About, 3 projects, a testimonial, prices, Paystack, scheduled emails, Google). Each item has a **Fix** button that opens the right place; it disappears when everything is done (or press **Hide**).

**Work → Add ready-written projects** adds MXPass, lordbismark.me and Oscar Wizzy Foundation as hidden drafts with text, tags, results and screenshots (`public/work/`). Open each, check it, add screenshots where missing, then tick **Show on the website**.

## Pricing, offers and deposits

**Website → Pricing** holds your packages and, under **Offers, deposit & payment terms**:

- **Launch prices banner:** tells visitors these are early prices (raise them later without awkwardness).
- **Founding-client discount:** a % off (one-time, monthly or everything) with “spots left”. The site shows the old price crossed out and the new one. Lower *spots left* as clients sign; switch it off at 0.
- **Deposit:** a % to start; each package shows “GH₵ X to start”.
- **Instalments:** up to N monthly payments.
- **Project terms:** what every project includes (rounds of changes, extras quoted first, ownership, domain).

Each package also has a **scope line** (pages · rounds of changes · delivery time) and an optional **highlighted extra** (e.g. “3 months of Care plan free”).

**Two ways clients pay a deposit:**

1. **Straight away (fixed-price packages).** Tick *Let clients pay the deposit right after the contact form* on a package (Starter site is on by default) and keep *Pay now after the contact form* switched on. When someone picks that package (e.g. from its **Get started** button), the form shows “Pay the GH₵ … deposit now”. After sending, they see “check your inbox”, get the payment link by email, and are taken to the payment page. The lead is marked *Proposal sent*. Needs a Paystack key (see **Payments**).
2. **After your quote (everything else).** Open the lead in **Leads**, check the package, press **Send deposit link**. The deposit (with any founding-client discount) is worked out from your prices, emailed to the client with the price breakdown, and noted on the lead. **Custom payment…** is there for any other amount.

In **Payments → New payment request**, *Quick fill from your prices* fills in a deposit, balance, full price, instalment or month of a plan, already discounted. If you saved Pricing before these existed, your old (blank) prices stay: type the new ones, or press **Reset** on the Pricing page to load the suggested launch prices.

## Where leads come from

Every quote request records how the person first found the site (Google, Instagram, WhatsApp, lordbismark.me, Direct…), the first page they saw and, if present, the `utm_` campaign. You see it on each lead, in the CSV export and in **Overview → Where leads come from**. Tip: share links like `https://markmix-digital.vercel.app/?utm_source=instagram&utm_campaign=december` so campaigns show by name.

## Payments (Paystack)

1. Create a [Paystack](https://dashboard.paystack.com) business account (Ghana: card + mobile money) and finish its business verification.
2. **Settings → API Keys & Webhooks:** add both secret keys to Vercel **once**, then redeploy:
   - `PAYSTACK_TEST_SECRET_KEY` = the **Test Secret Key** (`sk_test_…`)
   - `PAYSTACK_LIVE_SECRET_KEY` = the **Live Secret Key** (`sk_live_…`), once your business is verified
3. On the same page, set **both** the Test and the Live **Webhook URL** to `https://markmix-digital.vercel.app/api/paystack`.
4. **Dashboard → Payments → Paystack mode:** choose **Test** or **Live**. It takes effect within a minute, with no redeploy. Only you (super admin) can switch it. Test payments are labelled *Test* and never count in your totals. A payment started in one mode still confirms after you switch.

   The keys stay only in Vercel: they're never stored in the database or sent to the browser. (The older single `PAYSTACK_SECRET_KEY` still works.)
5. In the dashboard: **Payments → New payment request** (or **Request payment** on a lead). Send the link by email, WhatsApp or copy it. The client pays on Paystack's page; the request turns **Paid** and you both get an email. Paid in cash or by transfer? Use **Mark paid** and add a note.

The amount and currency are checked with Paystack before anything is marked paid, and card details never touch this site.

## Donations

The **Donate page** (`/donate`) lets anyone support Markmix projects (Markmix PDF Suite, MXPass, the free tools, or all of them) with mobile money, card or bank. Paystack's secure popup opens **on the page itself**, so nobody is sent away to another site.

1. Run [`supabase/markmix.sql`](supabase/markmix.sql) again (it adds the donations table).
2. It uses the same Paystack keys, the same Test/Live switch and the same webhook (`https://markmix-digital.vercel.app/api/paystack`) as Payments. Nothing else to set up, and **no public key is needed**: the server starts each payment and gives the popup a one-time code.
3. **Dashboard → Donations → Donate page:** switch donations on or off, edit the text, the quick amounts, the smallest amount and the projects (each can have a target with a progress bar). The footer gets a **Donate** link while donations are on.
4. **Dashboard → Donations:** totals per project, every donation (with the donor's message), a CSV download, and **Add a donation by hand** for cash or MoMo sent straight to you. **Copy donate link** gives a link that preselects a project, e.g. `/donate?project=markmix-pdf-suite`.

Every donation is checked with Paystack (status, amount and currency) before it counts. You get an email for each one, and the donor gets a thank-you receipt. The public supporters list shows first names and messages only (never emails or amounts), and donors can choose to stay anonymous.

**Payment links (`/pay`) now open the same popup too.** If a browser can't open it, they fall back to Paystack's own checkout page.

## Emails on a schedule

With `CRON_SECRET` set in Vercel, add the same value in GitHub → **Markmix-Digital/website → Settings → Secrets and variables → Actions → New repository secret** named `CRON_SECRET`. Then:

- **Every morning:** an email if any lead is still **New** after 2 days, or a payment request has waited 7+ days (each lead is mentioned at most once a day). Nothing to report = no email.
- **Every Monday:** last week's leads by where they came from, money received, and what your admins changed.

Turn either off in **Dashboard → Email**. To test now: GitHub → **Actions → Scheduled emails → Run workflow**.

## Uptime alerts

GitHub checks the main pages and `/api/health` every hour. If something is down, it opens an issue labelled **site-down** (GitHub emails you); it closes it when the site is back. Turn on email notifications for this repo in GitHub (Watch → All activity, or at least Issues) to get them.

## Google

- **Search Console:** go to [search.google.com/search-console](https://search.google.com/search-console), add a **URL prefix** property for `https://markmix-digital.vercel.app/`, verify with the **HTML tag** method (paste the tag into **Site & footer → Google Search Console code**, press **Publish now**, then click **Verify**), then **Sitemaps → add** `sitemap-index.xml`.
- **Google Business Profile (optional):** at [business.google.com](https://business.google.com), choose **Online business / I deliver goods and services to my customers**, answer **No** to “Do you want to add a location customers can visit?”, and add your service areas. No address is shown publicly. Paste the profile's share link into **Site & footer → Google Business Profile link**.

## Free tools and MXPass

The free tools at `/tools` run entirely in the browser and need no setup.

**MXPass lives only here:** `markmix-digital.vercel.app/tools/mxpass`. The old addresses (lordbismark.me/tools/mxpass, lordbismark.me/mxpass and onebismark-mxpass.vercel.app) now show a "MXPass has moved" page that offers any vaults saved in that browser as downloads, then sends people here. Updates arrive automatically every day through the **Update MXPass** workflow. It opens a pull request; if GitHub doesn't allow that in this repo, you get an issue named *“MXPass … is ready”* instead: open its link, press **Create pull request**, then merge.

To use the optional cloud storage in MXPass on this address:

1. In each cloud app console, add the redirect URI `https://markmix-digital.vercel.app/tools/mxpass/cloud` (Dropbox App Console, Google Cloud OAuth client, Microsoft Entra app registration).
2. In GitHub → **Markmix-Digital/website → Settings → Secrets and variables → Actions → Variables**, add the same values you used on lordbismark.me: `MXPASS_DROPBOX_APP_KEY`, `MXPASS_GDRIVE_CLIENT_ID`, `MXPASS_ONEDRIVE_CLIENT_ID`. Then run **Actions → Update MXPass → Run workflow**.

Fingerprint unlock is tied to the website address, so people set it up once more on the new address.

## Later: a custom domain

Add the domain in Vercel → Project → **Domains**, set `SITE_URL` to it (e.g. `https://markmix.com`), add `https://markmix.com/**` to the Supabase redirect URLs, and redeploy. Then, in the **lordbismark.me** Vercel project, set `PUBLIC_MARKMIX_URL` to the new address and redeploy it too (it's used for the /md dashboard and the links to Markmix).

To put the dashboard on its own subdomain (like ctrl.lordbismark.me), add that subdomain in Vercel too and set `DASHBOARD_HOST` to it.
