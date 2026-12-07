import type { APIRoute } from 'astro';
import { corsJson, preflight, readBody, clean, sendTo, mailConfig } from '../../../lib/api';
import { isAdminToken, bearer } from '../../../lib/admin-auth';
import { serviceClient } from '../../../lib/supabase';
import { money, type Payment } from '../../../lib/paystack';
import { getContent } from '../../../lib/content';

export const prerender = false;

/** Dashboard → Payments → "Email the link": sends the payer their private payment link. */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const POST: APIRoute = async ({ request, site, url }) => {
  if (!(await isAdminToken(bearer(request)))) return corsJson(request, { error: 'Unauthorized' }, 401);
  const db = serviceClient();
  if (!db) return corsJson(request, { error: 'Not configured' }, 503);
  const body = await readBody(request);
  const { data } = await db.from('mm_payments').select('*').eq('id', clean(body.id, 60)).maybeSingle();
  const p = data as Payment | null;
  if (!p) return corsJson(request, { error: 'Payment not found.' }, 404);
  if (!p.email) return corsJson(request, { error: 'This payment has no email address.' }, 400);
  const [mail, { site: s }] = await Promise.all([mailConfig(), getContent()]);
  const base = (site?.href ?? url.origin).replace(/\/$/, '');
  const res = await sendTo({
    to: p.email,
    subject: `Payment request: ${p.description}`,
    text: `Hi ${p.name.split(' ')[0] || 'there'},\n\nHere's the secure link to pay ${money(p.amount_minor, p.currency)} for "${p.description}" (card or mobile money):\n\n${base}/pay?r=${p.token}\n\nThank you!\n${mail.signature || `${s.name} ${s.nameAccent}`}`,
  });
  return corsJson(request, res.ok ? { ok: true } : { error: res.error || 'Couldn’t send the email.' }, res.ok ? 200 : 502);
};
