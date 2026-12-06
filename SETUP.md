# Setting up the Markmix Digital website

This site shares the **same Supabase project as lordbismark.me**, so your dashboard login, two-factor and GitHub sign-in all work here too. Nothing in lordbismark.me's data is changed.

## 1. Add the Markmix tables (2 minutes)

1. Open [Supabase](https://supabase.com/dashboard) → your lordbismark.me project → **SQL Editor** → **New query**.
2. Paste everything from [`supabase/markmix.sql`](supabase/markmix.sql) and click **Run**.

It creates `mm_settings`, `mm_projects`, `mm_pages` and `mm_leads` with the right permissions and adds four starter projects plus Privacy and Terms pages. It's safe to run again later; it never deletes anything.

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

## 5. Fill in your details

In the dashboard:

- **Site & footer:** email, WhatsApp number, phone and social links.
- **Pricing:** real prices (blank prices show "Custom quote").
- **Work:** add cover images and the full story for each project.
- **About:** your photo and story.

## Free tools and MXPass updates

The free tools at `/tools` run entirely in the browser and need no setup. MXPass (`/tools/mxpass`) is copied from **onebismark/onebismark-mxpass**. The **Update MXPass** GitHub Action checks for a new version every day and opens a pull request when there is one.

- Allow it once: GitHub → this repo → **Settings → Actions → General → Workflow permissions** → tick **Allow GitHub Actions to create and approve pull requests**.
- If the MXPass repo is private, create a fine-grained token with read access to it (GitHub → Settings → Developer settings → Fine-grained tokens) and save it in this repo as the Actions secret **MXPASS_TOKEN**.

## Later: a custom domain

Add the domain in Vercel → Project → **Domains**, set `SITE_URL` to it (e.g. `https://markmix.com`), add `https://markmix.com/**` to the Supabase redirect URLs, and redeploy.

To put the dashboard on its own subdomain (like ctrl.lordbismark.me), add that subdomain in Vercel too and set `DASHBOARD_HOST` to it.
