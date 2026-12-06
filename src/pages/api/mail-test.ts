import type { APIRoute } from 'astro';
import { corsJson, preflight, mailConfig, sendTo, isEmail, readBody, clean } from '../../lib/api';
import { isSuperToken, bearer } from '../../lib/admin-auth';

export const prerender = false;

/** Dashboard → Email → "Send a test email" (super admin only). */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const POST: APIRoute = async ({ request }) => {
  if (!(await isSuperToken(bearer(request)))) return corsJson(request, { error: 'Only the super admin can do this.' }, 401);
  const body = await readBody(request);
  const cfg = await mailConfig();
  const to = clean(body.to, 254);
  const recipients = isEmail(to) ? [to] : cfg.notify;
  const res = await sendTo({
    to: recipients,
    subject: 'Test email from your Markmix Digital website',
    text: `This is a test from Dashboard → Email.\n\nSent from: ${cfg.from}\nReplies go to: ${cfg.replyTo}\nAlerts go to: ${cfg.notify.join(', ')}\n\nIf you can read this, email is working.\n\n${cfg.signature}`,
  });
  return corsJson(request, { ok: res.ok, to: recipients, from: cfg.from, error: res.error }, res.ok ? 200 : 502);
};

/** What's in use right now (shown in the dashboard), including the fallbacks from Vercel. */
export const GET: APIRoute = async ({ request }) => {
  if (!(await isSuperToken(bearer(request)))) return corsJson(request, { error: 'Only the super admin can do this.' }, 401);
  const cfg = await mailConfig();
  return corsJson(request, { from: cfg.from, replyTo: cfg.replyTo, notify: cfg.notify, configured: cfg.configured });
};
