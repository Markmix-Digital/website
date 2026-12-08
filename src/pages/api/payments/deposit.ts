import type { APIRoute } from 'astro';
import { corsJson, preflight, readBody, clean } from '../../../lib/api';
import { isAdminToken, bearer } from '../../../lib/admin-auth';
import { serviceClient } from '../../../lib/supabase';
import { getContent } from '../../../lib/content';
import { createDeposit, emailDeposit } from '../../../lib/deposit';

export const prerender = false;

/** Dashboard → Leads → "Send deposit link": makes the payment request from the pricing settings and emails it. */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const POST: APIRoute = async ({ request, site, url }) => {
  if (!(await isAdminToken(bearer(request)))) return corsJson(request, { error: 'Unauthorized' }, 401);
  const db = serviceClient();
  if (!db) return corsJson(request, { error: 'Not configured' }, 503);
  const body = await readBody(request);
  const { data: lead } = await db.from('mm_leads').select('id,name,email,notes').eq('id', clean(body.lead_id, 60)).maybeSingle();
  if (!lead) return corsJson(request, { error: 'Lead not found.' }, 404);
  const { pricing, site: s } = await getContent();
  const made = await createDeposit(db, { pricing, packageName: clean(body.package, 120), leadId: lead.id, name: lead.name, email: lead.email });
  if (!('payment' in made) || !made.payment) return corsJson(request, { error: ('error' in made && made.error) || 'Couldn’t make the link.' }, 400);
  const base = (site?.href ?? url.origin).replace(/\/$/, '');
  const sent = await emailDeposit(made.payment, made.quote, base, pricing.currency, `${s.name} ${s.nameAccent}`.trim());
  const note = `${new Date().toISOString().slice(0, 10)}: deposit link sent (${made.payment.reference})`;
  await db.from('mm_leads').update({ status: 'proposal', notes: [lead.notes, note].filter(Boolean).join('\n') }).eq('id', lead.id);
  return corsJson(request, {
    ok: true, emailed: sent.ok, token: made.payment.token, amount_minor: made.payment.amount_minor, description: made.payment.description,
    ...(sent.ok ? {} : { error: sent.error || 'The link was made but the email didn’t send. Copy it from Payments.' }),
  });
};
