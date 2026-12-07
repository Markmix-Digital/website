import type { APIRoute } from 'astro';
import { serviceClient } from '../../../lib/supabase';
import { mailConfig, sendTo, dashboardLink } from '../../../lib/api';
import { cronAllowed, unauthorized, done } from '../../../lib/cron';
import { money } from '../../../lib/paystack';

export const prerender = false;

/**
 * Every morning: if any quote requests are still "New" after 2 days, email a reminder (each lead is
 * included at most once a day), plus payment links still unpaid after a week.
 * Switch off in Dashboard → Email → "Daily reminder".
 */
export const POST: APIRoute = async ({ request }) => {
  if (!cronAllowed(request)) return unauthorized();
  const db = serviceClient();
  if (!db) return done({ ok: false, error: 'not configured' });
  const mail = await mailConfig();
  const { mail: settings } = await (await import('../../../lib/content')).getContent();
  if (settings.dailyReminders === false) return done({ ok: true, skipped: 'switched off' });

  const twoDaysAgo = new Date(Date.now() - 2 * 864e5).toISOString();
  const dayAgo = new Date(Date.now() - 20 * 36e5).toISOString();
  const { data: leads } = await db.from('mm_leads')
    .select('id,name,company,project_type,budget,channel,created_at,reminded_at')
    .eq('status', 'new').lte('created_at', twoDaysAgo)
    .or(`reminded_at.is.null,reminded_at.lt."${dayAgo}"`)
    .order('created_at').limit(50);
  const { data: unpaid } = await db.from('mm_payments')
    .select('description,amount_minor,currency,name,email,created_at')
    .eq('status', 'pending').lte('created_at', new Date(Date.now() - 7 * 864e5).toISOString()).limit(20);

  if (!leads?.length && !unpaid?.length) return done({ ok: true, leads: 0, unpaid: 0 });
  const days = (d: string) => Math.max(2, Math.round((Date.now() - new Date(d).getTime()) / 864e5));
  const lines = [
    ...(leads?.length ? [`${leads.length} quote request${leads.length === 1 ? ' is' : 's are'} still marked New:`, '',
      ...leads.map((l) => `• ${l.name}${l.company ? ` (${l.company})` : ''}: ${l.project_type || 'project'}${l.budget ? `, ${l.budget}` : ''}${l.channel ? ` · via ${l.channel}` : ''} · ${days(l.created_at)} days ago`), '',
      `Reply, then change the status in the dashboard: ${dashboardLink('/leads')}`, ''] : []),
    ...(unpaid?.length ? ['Payment links not paid after a week:', '',
      ...unpaid.map((p) => `• ${money(p.amount_minor, p.currency)} · ${p.description} · ${p.name || p.email}`), '',
      `Payments: ${dashboardLink('/payments')}`] : []),
  ];
  const res = await sendTo({ to: mail.notify, subject: leads?.length ? `Reminder: ${leads.length} quote request${leads.length === 1 ? '' : 's'} waiting for a reply` : 'Reminder: unpaid payment links', text: lines.join('\n') });
  if (res.ok && leads?.length) await db.from('mm_leads').update({ reminded_at: new Date().toISOString() }).in('id', leads.map((l) => l.id));
  return done({ ok: res.ok, leads: leads?.length ?? 0, unpaid: unpaid?.length ?? 0, error: res.error });
};
