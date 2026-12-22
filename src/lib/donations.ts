// Donations to Markmix projects. The visitor stays on /donate the whole time: the server starts the
// payment with Paystack and the Paystack popup opens over the page. Every payment is checked with
// Paystack (amount and currency) before it counts. Needs a Paystack key in Vercel (see SETUP.md).
import { serviceClient } from './supabase';
import { paystackCall, paymentsEnabled, verifyTx, money } from './paystack';
import { mailConfig, sendTo, dashboardLink, siteBase, isEmail, clean } from './api';
import { getContent } from './content';
import type { DonateProject, DonateSettings } from '../content/defaults';

export interface Donation {
  id: string; reference: string; project: string; name: string; email: string; message: string; anonymous: boolean;
  amount_minor: number; currency: string; status: 'pending' | 'paid' | 'failed' | 'abandoned';
  paid_at: string | null; channel: string; paystack_id: string; note: string; created_at: string; test: boolean;
}

const MAX_GHS = 100_000;
export const visibleProjects = (d: DonateSettings) => d.projects.filter((p) => p.show && p.slug && p.name);
export const projectName = (d: DonateSettings, slug: string) => d.projects.find((p) => p.slug === slug)?.name || 'Markmix projects';
export const donationsOn = async (d: DonateSettings) => d.enabled && visibleProjects(d).length > 0 && (await paymentsEnabled());

export class DonateError extends Error {}

/** Save a pending donation and ask Paystack for a checkout. Returns what the popup needs. */
export async function startDonation(input: Record<string, unknown>) {
  const { donate } = await getContent();
  if (!(await donationsOn(donate))) throw new DonateError('Donations aren’t switched on right now.');
  const projects = visibleProjects(donate);
  const project = projects.find((p) => p.slug === clean(input.project, 80)) ?? projects[0];
  const amount = Math.round(Number(String(input.amount ?? '').replace(/[^0-9.]/g, '')) * 100);
  const min = Math.max(1, Number(donate.minAmount) || 1) * 100;
  if (!Number.isFinite(amount) || amount < min) throw new DonateError(`The smallest donation is ${money(min)}.`);
  if (amount > MAX_GHS * 100) throw new DonateError(`For gifts over ${money(MAX_GHS * 100)}, please contact us.`);
  const email = clean(input.email, 254).toLowerCase();
  if (!isEmail(email)) throw new DonateError('Enter your email address for the receipt.');
  const name = clean(input.name, 80);
  const message = clean(input.message, 280);
  const anonymous = input.anonymous === true || input.anonymous === 'true' || input.anonymous === 'on';

  const db = serviceClient();
  if (!db) throw new DonateError('Donations aren’t available right now.');
  // Make the id and reference here, so saving the donation and asking Paystack happen at the same time.
  const id = crypto.randomUUID();
  const reference = `MMD-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
  const [saved, tx] = await Promise.all([
    db.from('mm_donations').insert({ id, reference, project: project.slug, name, email, message, anonymous, amount_minor: amount, currency: 'GHS' }),
    paystackCall('/transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email,
        amount,
        currency: 'GHS',
        reference,
        callback_url: `${siteBase()}/donate?reference=${reference}`,
        metadata: {
          kind: 'donation', donation_id: id, project: project.slug,
          custom_fields: [{ display_name: 'Donation to', variable_name: 'project', value: project.name.slice(0, 100) }],
        },
      }),
    }),
  ]);
  if (saved.error) throw new Error(saved.error.message || 'could not save donation');
  const row = { reference };
  return { accessCode: tx.access_code as string, reference: row.reference as string, url: tx.authorization_url as string };
}

/**
 * Check a donation with Paystack. If it really succeeded for the right amount, mark it paid (once)
 * and send the thank-you and notification emails. Used by the popup and by the webhook.
 */
export async function confirmDonation(reference: string): Promise<Donation | null> {
  if (!/^MMD-[A-Z0-9]{6,40}$/.test(reference)) return null;
  const db = serviceClient();
  if (!db) return null;
  const { data: d } = await db.from('mm_donations').select('*').eq('reference', reference).maybeSingle();
  if (!d) return null;
  const donation = d as Donation;
  if (donation.status === 'paid') return donation;
  const tx = await verifyTx(reference);
  const right = tx.status === 'success'
    && Number(tx.amount) === Number(donation.amount_minor)
    && String(tx.currency).toUpperCase() === donation.currency.toUpperCase()
    && (tx.metadata?.donation_id ?? donation.id) === donation.id;
  if (!right) {
    if (tx.status === 'failed') await db.from('mm_donations').update({ status: 'failed' }).eq('id', donation.id).eq('status', 'pending');
    return { ...donation, status: tx.status === 'failed' ? 'failed' : donation.status };
  }
  // Only the first confirmation changes it (and sends emails): popup and webhook can both arrive.
  const { data: updated } = await db.from('mm_donations')
    .update({ status: 'paid', paid_at: tx.paid_at || new Date().toISOString(), channel: String(tx.channel || ''), paystack_id: String(tx.id || ''), test: !!tx.test })
    .eq('id', donation.id).eq('status', 'pending').select('*').maybeSingle();
  if (updated) await thankYouEmails(updated as Donation).catch((e) => console.error('[donation email]', e));
  return (updated as Donation) ?? { ...donation, status: 'paid' };
}

async function thankYouEmails(d: Donation) {
  const [mail, { site, donate }] = await Promise.all([mailConfig(), getContent()]);
  const brand = `${site.name} ${site.nameAccent}`.trim();
  const project = projectName(donate, d.project);
  const first = d.name.split(' ')[0] || 'there';
  await Promise.allSettled([
    sendTo({
      to: mail.notify,
      subject: `${d.test ? '[TEST] ' : ''}New donation: ${money(d.amount_minor, d.currency)} for ${project}`,
      text: `${d.name || 'Someone'}${d.anonymous ? ' (asked to stay anonymous)' : ''} gave ${money(d.amount_minor, d.currency)} to ${project} (${d.channel.replace('_', ' ') || 'Paystack'}).\n${d.message ? `\nTheir message: “${d.message}”\n` : ''}\nReference: ${d.reference}\nEmail: ${d.email}\n\nAll donations: ${dashboardLink('/donations')}`,
    }),
    sendTo({
      to: d.email,
      subject: `Thank you for supporting ${project}`,
      text: `Hi ${first},\n\nThank you so much for your donation to ${project}. It helps keep our tools free for everyone.\n\nAmount: ${money(d.amount_minor, d.currency)}\nFor: ${project}\nReference: ${d.reference}\nDate: ${new Date(d.paid_at || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}\n\nKeep this email as your receipt.\n\n${mail.signature || brand}\n${siteBase()}`,
    }),
  ]);
}

export interface DonateStats {
  raised: Record<string, number>;
  supporters: Record<string, number>;
  total: number;
  recent: { name: string; project: string; message: string; when: string }[];
  /** Every paid donation's amount and date (for the overall goal). */
  paid: { amount: number; at: string }[];
}

/** Money raised for the overall goal, counting from the start of this month or year (or ever). */
export function raisedFor(stats: DonateStats | null, period: string, now = new Date()): { raised: number; count: number } {
  if (!stats) return { raised: 0, count: 0 };
  const from = period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : period === 'year' ? new Date(now.getFullYear(), 0, 1) : new Date(0);
  const list = stats.paid.filter((d) => new Date(d.at) >= from);
  return { raised: list.reduce((a, d) => a + d.amount, 0), count: list.length };
}

/** Totals per project and the latest supporters for the public page (names only, never emails or amounts per person). */
export async function donateStats(): Promise<DonateStats> {
  const out: DonateStats = { raised: {}, supporters: {}, total: 0, recent: [], paid: [] };
  const db = serviceClient();
  if (!db) return out;
  const { data } = await db.from('mm_donations').select('project, name, message, anonymous, amount_minor, paid_at')
    .eq('status', 'paid').eq('test', false).order('paid_at', { ascending: false }).limit(2000);
  for (const d of data ?? []) {
    out.raised[d.project] = (out.raised[d.project] ?? 0) + Number(d.amount_minor);
    out.supporters[d.project] = (out.supporters[d.project] ?? 0) + 1;
    out.total += Number(d.amount_minor);
    if (d.paid_at) out.paid.push({ amount: Number(d.amount_minor), at: d.paid_at });
    if (out.recent.length < 12) out.recent.push({ name: d.anonymous || !d.name ? 'A kind supporter' : d.name.split(' ').slice(0, 2).join(' '), project: d.project, message: d.anonymous ? '' : (d.message || ''), when: d.paid_at });
  }
  return out;
}

export type { DonateProject };
