import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';
import { mailConfig, sendTo, dashboardLink } from '../../../lib/api';
import { getContent } from '../../../lib/content';
import { cronAllowed, unauthorized, done } from '../../../lib/cron';
import { money } from '../../../lib/paystack';

export const prerender = false;

const SETTING_NAMES: Record<string, string> = {
  site: 'Site & footer', theme: 'Colours', mail: 'Email', home: 'Homepage', services: 'Services', pricing: 'Pricing', process: 'How we work',
  about: 'About', faq: 'Questions', contact: 'Contact form', work_page: 'Work page', case_study: 'Project pages', tools: 'Free tools',
  notfound: 'Not-found page', testimonials: 'Testimonials',
};
const TABLE: Record<string, string> = { mm_projects: 'project', mm_pages: 'page', mm_leads: 'lead', mm_payments: 'payment', mm_staff: 'admin' };

/** Monday morning: last week's leads, payments, and what your admins changed. Off switch: Dashboard → Email. */
export const POST: APIRoute = async ({ request }) => {
  if (!cronAllowed(request)) return unauthorized();
  const db = serviceClient();
  if (!db) return done({ ok: false, error: 'not configured' });
  const [mail, { mail: settings, site }] = await Promise.all([mailConfig(), getContent()]);
  if (settings.weeklySummary === false) return done({ ok: true, skipped: 'switched off' });

  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const [{ data: leads }, { data: paid }, { data: changes }, { count: waiting }] = await Promise.all([
    db.from('mm_leads').select('name,project_type,status,channel').gte('created_at', since).neq('status', 'spam'),
    db.from('mm_payments').select('amount_minor,currency,description,name').eq('status', 'paid').gte('paid_at', since),
    db.from('mm_audit').select('actor_email,action,table_name,row_key,row_label').eq('actor_role', 'admin').gte('at', since).order('id', { ascending: false }).limit(500),
    db.from('mm_leads').select('id', { count: 'exact', head: true }).eq('status', 'new'),
  ]);

  const byChannel = new Map<string, number>();
  (leads ?? []).forEach((l) => byChannel.set(l.channel || 'unknown', (byChannel.get(l.channel || 'unknown') ?? 0) + 1));
  const received = (paid ?? []).reduce((a, p) => a + Number(p.amount_minor), 0);
  const byAdmin = new Map<string, string[]>();
  (changes ?? []).forEach((c) => {
    const what = c.table_name === 'mm_settings' ? (SETTING_NAMES[c.row_key] ?? c.row_key) : `${TABLE[c.table_name] ?? c.table_name} “${c.row_label}”`;
    const list = byAdmin.get(c.actor_email) ?? [];
    list.push(`${c.action === 'insert' ? 'added' : c.action === 'delete' ? 'deleted' : 'changed'} ${what}`);
    byAdmin.set(c.actor_email, list);
  });

  const text = [
    `Your week at ${site.name} ${site.nameAccent}`.trim(), '',
    `QUOTE REQUESTS: ${leads?.length ?? 0} new${waiting ? ` · ${waiting} still waiting for a reply` : ''}`,
    ...[...byChannel].sort((a, b) => b[1] - a[1]).map(([k, n]) => `  ${k}: ${n}`),
    ...(leads ?? []).slice(0, 10).map((l) => `  • ${l.name}: ${l.project_type || 'project'} (${l.status})`), '',
    `PAYMENTS: ${money(received)} received${paid?.length ? ` from ${paid.length} payment${paid.length === 1 ? '' : 's'}` : ''}`,
    ...(paid ?? []).map((p) => `  • ${money(Number(p.amount_minor), p.currency)} · ${p.description} · ${p.name}`), '',
    `CHANGES BY YOUR ADMINS: ${changes?.length ?? 0}`,
    ...[...byAdmin].flatMap(([who, list]) => [`  ${who} (${list.length}):`, ...[...new Set(list)].slice(0, 8).map((x) => `    – ${x}`)]),
    ...(changes?.length ? ['', `Review or undo any change: ${dashboardLink('/log')}`] : []), '',
    `Dashboard: ${dashboardLink('/overview')}`,
  ].join('\n');
  const res = await sendTo({ to: mail.notify, subject: `Weekly summary: ${leads?.length ?? 0} leads, ${money(received)} received`, text });
  return done({ ok: res.ok, leads: leads?.length ?? 0, payments: paid?.length ?? 0, changes: changes?.length ?? 0, error: res.error });
};
