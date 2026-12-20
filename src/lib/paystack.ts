// Online payments with Paystack (cards, mobile money, bank) for payment requests made in the dashboard.
// Needs PAYSTACK_SECRET_KEY in Vercel (Paystack → Settings → API Keys & Webhooks). Test keys work too.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './supabase';
import { siteBase, sendTo, mailConfig, dashboardLink } from './api';
import { getContent } from './content';

const API = 'https://api.paystack.co';
export const paystackKey = () => ((import.meta.env.PAYSTACK_SECRET_KEY as string | undefined) || '').trim();
export const paymentsEnabled = () => paystackKey().length > 0;

export interface Payment {
  id: string; token: string; reference: string; lead_id: string | null; name: string; email: string; description: string;
  amount_minor: number; currency: string; status: 'pending' | 'paid' | 'failed' | 'cancelled'; paid_at: string | null;
  channel: string; paystack_id: string; note: string; created_at: string;
}

export const money = (minor: number, currency = 'GHS') => {
  const sym = currency === 'GHS' ? 'GH₵' : `${currency} `;
  return `${sym}${(minor / 100).toLocaleString('en-GH', { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

export async function paystackCall(path: string, init?: RequestInit) {
  const res = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${paystackKey()}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) throw new Error(body.message || `Paystack error ${res.status}`);
  return body.data;
}

export async function paymentByToken(token: string): Promise<Payment | null> {
  const db = serviceClient();
  if (!db || !/^[a-f0-9]{32}$/.test(token)) return null;
  const { data } = await db.from('mm_payments').select('*').eq('token', token).maybeSingle();
  return (data as Payment) ?? null;
}

/**
 * Start a checkout. Returns the access code (opens the Paystack popup on our own page) and Paystack's
 * payment page address (used only if the popup can't open). Each attempt gets its own reference.
 */
export async function startCheckout(p: Payment, returnUrl: string): Promise<{ url: string; accessCode: string; reference: string }> {
  const data = await paystackCall('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: p.email,
      amount: p.amount_minor,
      currency: p.currency,
      reference: `${p.reference}-${Date.now().toString(36).toUpperCase()}`,
      callback_url: returnUrl,
      metadata: { payment_id: p.id, description: p.description, custom_fields: [{ display_name: 'For', variable_name: 'for', value: p.description.slice(0, 100) }] },
    }),
  });
  return { url: data.authorization_url as string, accessCode: data.access_code as string, reference: data.reference as string };
}

/**
 * Check a transaction with Paystack and, if it really succeeded for the right amount, mark the payment
 * as paid (once) and send the emails. Used by the return page and the webhook.
 */
export async function confirm(reference: string): Promise<Payment | null> {
  if (!paymentsEnabled() || !/^[A-Za-z0-9._=-]{6,100}$/.test(reference)) return null;
  const db = serviceClient();
  if (!db) return null;
  const tx = await paystackCall(`/transaction/verify/${encodeURIComponent(reference)}`);
  const id = tx?.metadata?.payment_id as string | undefined;
  if (!id) return null;
  const { data: p } = await db.from('mm_payments').select('*').eq('id', id).maybeSingle();
  if (!p) return null;
  const payment = p as Payment;
  if (tx.status !== 'success' || Number(tx.amount) !== Number(payment.amount_minor) || String(tx.currency).toUpperCase() !== payment.currency.toUpperCase()) {
    return payment;
  }
  // Only the first confirmation changes it (and sends emails): webhook and return page can both arrive.
  const { data: updated } = await db.from('mm_payments')
    .update({ status: 'paid', paid_at: tx.paid_at || new Date().toISOString(), channel: String(tx.channel || ''), paystack_id: String(tx.id || ''), note: payment.note })
    .eq('id', payment.id).eq('status', 'pending').select('*').maybeSingle();
  if (updated) await paidEmails(updated as Payment);
  return (updated as Payment) ?? { ...payment, status: 'paid' };
}

async function paidEmails(p: Payment) {
  const [mail, { site }] = await Promise.all([mailConfig(), getContent()]);
  const brand = `${site.name} ${site.nameAccent}`.trim();
  await Promise.allSettled([
    sendTo({ to: mail.notify, subject: `Payment received: ${money(p.amount_minor, p.currency)} from ${p.name || p.email}`, text: `${p.name || p.email} paid ${money(p.amount_minor, p.currency)} for "${p.description}" (${p.channel || 'Paystack'}).\nReference: ${p.reference}\n\nOpen in the dashboard: ${dashboardLink('/payments')}` }),
    p.email && sendTo({ to: p.email, subject: `Payment received — thank you`, text: `Hi ${p.name.split(' ')[0] || 'there'},\n\nWe've received your payment, thank you!\n\nAmount: ${money(p.amount_minor, p.currency)}\nFor: ${p.description}\nReference: ${p.reference}\n\nYour receipt (PDF):\n${siteBase()}/api/docs/invoice?r=${p.token}\n\n${mail.signature || brand}` }),
  ]);
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body, using the secret key. */
export function validWebhook(raw: string, signature: string | null) {
  if (!signature || !paymentsEnabled()) return false;
  const expected = createHmac('sha512', paystackKey()).update(raw).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
