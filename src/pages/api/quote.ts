import type { APIRoute } from 'astro';
import { json, isEmail, clean, readBody, rateLimited, verifyTurnstile, sendTo, fill, mailConfig, dashboardLink } from '../../lib/api';
import { serviceClient } from '../../lib/supabase';
import { getContent } from '../../lib/content';
import { channelOf } from '../../lib/channel';
import { createDeposit, emailDeposit, instantPackages } from '../../lib/deposit';
import { paymentsEnabled } from '../../lib/paystack';

export const prerender = false;

/** Quote requests from /contact: saved to the dashboard (Leads), emailed to you, auto-reply to the client. */
export const POST: APIRoute = async ({ request, site, url }) => {
  if (rateLimited(request, 'quote', 5)) return json({ error: 'Too many requests. Please wait a few minutes and try again.' }, 429);
  const body = await readBody(request);
  if (clean(body.website_url)) return json({ ok: true }); // honeypot: bots fill hidden fields
  if (!(await verifyTurnstile(request, body))) return json({ error: 'Please complete the “Verify you are human” check.' }, 400);

  const lead = {
    name: clean(body.name, 120),
    company: clean(body.company, 160),
    email: clean(body.email, 254).toLowerCase(),
    phone: clean(body.phone, 40),
    project_type: clean(body.project_type, 80),
    budget: clean(body.budget, 80),
    timeline: clean(body.timeline, 80),
    message: clean(body.message, 5000),
    source: clean(body.source, 40) || 'contact',
    // Where they came from (saved in their browser on their first visit; see Layout.astro)
    landing_page: clean(body.src_landing_page, 200),
    referrer: clean(body.src_referrer, 300),
    utm_source: clean(body.src_utm_source, 80),
    utm_medium: clean(body.src_utm_medium, 80),
    utm_campaign: clean(body.src_utm_campaign, 120),
    channel: '',
  };
  lead.channel = channelOf(lead);
  if (!lead.name) return json({ error: 'Please tell us your name.' }, 400);
  if (!isEmail(lead.email)) return json({ error: 'Please enter a valid email address.' }, 400);
  if (lead.message.length < 10) return json({ error: 'Please tell us a little more about your project (at least a sentence).' }, 400);

  const db = serviceClient();
  if (!db) return json({ error: 'The form isn’t connected yet. Please email or WhatsApp us instead.' }, 503);
  const { data: saved, error } = await db.from('mm_leads').insert(lead).select('id').single();
  if (error) { console.error('[quote]', error.message); return json({ error: 'Sorry, something went wrong. Please try again or contact us directly.' }, 500); }

  const [{ contact, pricing, site: s }, mail] = await Promise.all([getContent(), mailConfig()]);

  // "Pay the deposit now" (fixed-price packages only; the amount comes from the pricing settings, never the browser)
  let payUrl = '';
  if (clean(body.pay_now) === 'yes' && (await paymentsEnabled()) && instantPackages(pricing).some((p) => p.name === lead.project_type)) {
    const made = await createDeposit(db, { pricing, packageName: lead.project_type, leadId: saved?.id ?? null, name: lead.name, email: lead.email });
    if ('payment' in made && made.payment) {
      const base = (site?.href ?? url.origin).replace(/\/$/, '');
      payUrl = `/pay?r=${made.payment.token}`;
      await emailDeposit(made.payment, made.quote, base, pricing.currency, `${s.name} ${s.nameAccent}`.trim()).catch((e) => console.error('[quote] deposit email', e));
      await db.from('mm_leads').update({ status: 'proposal', notes: `Deposit link sent automatically: ${made.payment.reference}` }).eq('id', saved!.id);
    } else console.error('[quote] deposit', 'error' in made ? made.error : '');
  }
  const first = lead.name.split(' ')[0];
  const details = [
    ['Name', lead.name], ['Company', lead.company], ['Email', lead.email], ['Phone / WhatsApp', lead.phone],
    ['Project', lead.project_type], ['Budget', lead.budget], ['Timeline', lead.timeline], ['Came from', lead.channel],
    ['Deposit', payUrl ? 'Chose to pay now: payment link sent (see Payments)' : ''],
  ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
  await Promise.allSettled([
    mail.notifyOnLead && sendTo({ to: mail.notify, replyTo: lead.email, subject: `New quote request: ${lead.project_type || 'project'} from ${lead.name}`, text: `${details}\n\n${lead.message}\n\nOpen in the dashboard: ${dashboardLink('/leads')}` }),
    mail.autoReply && !payUrl && contact.autoReplySubject && sendTo({
      to: lead.email,
      subject: fill(contact.autoReplySubject, { name: first, project_type: lead.project_type || 'project' }),
      text: fill(contact.autoReplyBody, { name: first, project_type: (lead.project_type || 'project').toLowerCase() }),
    }),
  ]);
  return json({ ok: true, payUrl });
};
