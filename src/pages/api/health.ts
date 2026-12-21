import type { APIRoute } from 'astro';
import { publicClient, serviceClient } from '../../lib/supabase';
import { corsJson, preflight } from '../../lib/api';
import { paystackKeys, paymentsMode, paymentsEnabled } from '../../lib/paystack';

export const prerender = false;

/**
 * Setup check: open /api/health to see whether the backend is wired up.
 * Shows only yes/no and error messages, never key values or private data.
 */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const GET: APIRoute = async ({ request }) => {
  const env = {
    PUBLIC_SUPABASE_URL: Boolean(import.meta.env.PUBLIC_SUPABASE_URL),
    PUBLIC_SUPABASE_ANON_KEY: Boolean(import.meta.env.PUBLIC_SUPABASE_ANON_KEY),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(import.meta.env.SUPABASE_SERVICE_ROLE_KEY),
    RESEND_API_KEY: Boolean(import.meta.env.RESEND_API_KEY),
  };

  const check = async (fn: () => PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    try {
      const { count, error } = await fn();
      return error ? { ok: false, error: error.message } : { ok: true, count };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  };

  const pub = publicClient();
  const svc = serviceClient();
  const projects = pub
    ? await check(() => pub.from('mm_projects').select('id', { count: 'exact', head: true }))
    : { ok: false, error: 'PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY missing in this deployment' };
  const leads = svc
    ? await check(() => svc.from('mm_leads').select('id', { count: 'exact', head: true }))
    : { ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY missing in this deployment' };

  // Readable from the dashboard on ctrl.lordbismark.me too (its setup checklist).
  return corsJson(request, {
    env,
    projects_readable: projects,
    quote_form_can_save: { ok: leads.ok, error: 'error' in leads ? leads.error : undefined },
    // Optional features (not errors when off)
    features: {
      emails: Boolean(import.meta.env.RESEND_API_KEY),
      payments_paystack: await paymentsEnabled(),
      // Which Paystack keys are set in Vercel (yes/no only) and which one is in use.
      paystack_test_key: Boolean(paystackKeys().test),
      paystack_live_key: Boolean(paystackKeys().live),
      paystack_mode: await paymentsMode(),
      scheduled_emails: Boolean(import.meta.env.CRON_SECRET),
      spam_check_turnstile: Boolean(import.meta.env.TURNSTILE_SECRET_KEY),
    },
    tip: !env.PUBLIC_SUPABASE_URL
      ? 'Add the env vars in Vercel for Production and Preview, then redeploy.'
      : !projects.ok
        ? 'Run supabase/markmix.sql in the Supabase SQL Editor.'
        : 'Backend looks good.',
  });
};
