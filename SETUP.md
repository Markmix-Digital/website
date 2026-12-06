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

- **Site & footer:** email, WhatsApp number, phone and social links.
- **Pricing:** real prices (blank prices show "Custom quote").
- **Work:** add cover images and the full story for each project.
- **About:** your photo and story.

## Free tools

The free tools at `/tools` run entirely in the browser and need no setup. MXPass stays on lordbismark.me (lordbismark.me/mxpass); the Tools page links to it, and old `/tools/mxpass` links here redirect there.

## Later: a custom domain

Add the domain in Vercel → Project → **Domains**, set `SITE_URL` to it (e.g. `https://markmix.com`), add `https://markmix.com/**` to the Supabase redirect URLs, and redeploy. Then, in the **lordbismark.me** Vercel project, set `PUBLIC_MARKMIX_URL` to the new address and redeploy it too (it's used for the /md dashboard and the links to Markmix).

To put the dashboard on its own subdomain (like ctrl.lordbismark.me), add that subdomain in Vercel too and set `DASHBOARD_HOST` to it.
