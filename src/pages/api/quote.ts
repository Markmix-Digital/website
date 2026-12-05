import type { APIRoute } from 'astro';
import { json, isEmail, clean, readBody, rateLimited, verifyTurnstile, sendTo, fill, ownerAddress, dashboardLink } from '../../lib/api';
import { serviceClient } from '../../lib/supabase';
import { getContent } from '../../lib/content';

export const prerender = false;

/** Quote requests from /contact: saved to the dashboard (Leads), emailed to you, auto-reply to the client. */
export const POST: APIRoute = async ({ request }) => {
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
  };
  if (!lead.name) return json({ error: 'Please tell us your name.' }, 400);
  if (!isEmail(lead.email)) return json({ error: 'Please enter a valid email address.' }, 400);
  if (lead.message.length < 10) return json({ error: 'Please tell us a little more about your project (at least a sentence).' }, 400);

  const db = serviceClient();
  if (!db) return json({ error: 'The form isn’t connected yet. Please email or WhatsApp us instead.' }, 503);
  const { error } = await db.from('mm_leads').insert(lead);
  if (error) { console.error('[quote]', error.message); return json({ error: 'Sorry, something went wrong. Please try again or contact us directly.' }, 500); }

  const { site, contact } = await getContent();
  const to = (import.meta.env.CONTACT_TO_EMAIL as string | undefined) || site.email || ownerAddress();
  const details = [
    ['Name', lead.name], ['Company', lead.company], ['Email', lead.email], ['Phone / WhatsApp', lead.phone],
    ['Project', lead.project_type], ['Budget', lead.budget], ['Timeline', lead.timeline],
  ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
  await Promise.allSettled([
    sendTo({ to, replyTo: lead.email, subject: `New quote request: ${lead.project_type || 'project'} from ${lead.name}`, text: `${details}\n\n${lead.message}\n\nOpen in the dashboard: ${dashboardLink('/leads')}` }),
    contact.autoReplySubject && sendTo({
      to: lead.email,
      replyTo: site.email || to,
      subject: fill(contact.autoReplySubject, { name: lead.name.split(' ')[0], project_type: lead.project_type || 'project' }),
      text: fill(contact.autoReplyBody, { name: lead.name.split(' ')[0], project_type: (lead.project_type || 'project').toLowerCase() }),
    }),
  ]);
  return json({ ok: true });
};
