// Online payments with Paystack (cards, mobile money, bank) for payment requests and donations.
// Keys live only in Vercel: PAYSTACK_TEST_SECRET_KEY and PAYSTACK_LIVE_SECRET_KEY (Paystack → Settings →
// API Keys & Webhooks). Which one is used is chosen in Dashboard → Payments → Test / Live, so switching
// needs no redeploy. The older single PAYSTACK_SECRET_KEY still works (sk_test_… or sk_live_…).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { serviceClient } from './supabase';
import { siteBase, sendTo, mailConfig, dashboardLink } from './api';
import { getContent } from './content';

const API = 'https://api.paystack.co';
export type PayMode = 'test' | 'live';
const env = (k: string) => (((import.meta.env as Record<string, string | undefined>)[k]) || '').trim();

/** The Paystack secret keys set in Vercel (never sent to the browser or stored in the database). */
export function paystackKeys(): Record<PayMode, string> {
  const legacy = env('PAYSTACK_SECRET_KEY');
  return {
    test: env('PAYSTACK_TEST_SECRET_KEY') || (legacy.startsWith('sk_test_') ? legacy : ''),
    live: env('PAYSTACK_LIVE_SECRET_KEY') || (legacy.startsWith('sk_live_') ? legacy : ''),
  };
}

/** Test or live, as chosen in the dashboard. Before you choose: test if a test key is set, else live. */
export async function paymentsMode(): Promise<PayMode> {
  const saved = (await getContent().catch(() => null))?.payments?.mode;
  if (saved === 'test' || saved === 'live') return saved;
  return paystackKeys().test ? 'test' : 'live';
}

/** The key for the chosen mode. Empty (payments off) if that mode's key isn't set: never a silent fallback. */
export const paystackKey = async () => paystackKeys()[await paymentsMode()];
export const paymentsEnabled = async () => (await paystackKey()).length > 0;

export interface Payment {
  id: string; token: string; reference: string; lead_id: string | null; name: string; email: string; description: string;
  amount_minor: number; currency: string; status: 'pending' | 'paid' | 'failed' | 'cancelled'; paid_at: string | null;
  channel: string; paystack_id: string; note: string; created_at: string; test?: boolean;
}

export const money = (minor: number, currency = 'GHS') => {
  const sym = currency === 'GHS' ? 'GH₵' : `${currency} `;
  return `${sym}${(minor / 100).toLocaleString('en-GH', { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

export async function paystackCall(path: string, init?: RequestInit, key?: string) {
  const res = await fetch(API + path, {
    ...init,
    headers: { Authorization: `Bearer ${key ?? (await paystackKey())}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(15000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.status === false) throw new Error(body.message || `Paystack error ${res.status}`);
  return body.data;
}

/**
 * Check a transaction with Paystack, using whichever key created it (a test payment started just
 * before you switched to live still confirms). Adds `test: true` for test-mode payments.
 */
export async function verifyTx(reference: string): Promise<any> {
  const keys = paystackKeys();
  const mode = await paymentsMode();
  const order = (mode === 'live' ? [keys.live, keys.test] : [keys.test, keys.live]).filter(Boolean);
  let last: unknown = new Error('Paystack is not set up');
  for (const key of order) {
    try {
      const tx = await paystackCall(`/transaction/verify/${encodeURIComponent(reference)}`, undefined, key);
      return { ...tx, test: tx?.domain ? tx.domain === 'test' : key === keys.test };
    } catch (e) { last = e; }
  }
  throw last;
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
  if (!/^[A-Za-z0-9._=-]{6,100}$/.test(reference)) return null;
  const db = serviceClient();
  if (!db) return null;
  const tx = await verifyTx(reference);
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
    .update({ status: 'paid', paid_at: tx.paid_at || new Date().toISOString(), channel: String(tx.channel || ''), paystack_id: String(tx.id || ''), note: payment.note, test: !!tx.test })
    .eq('id', payment.id).eq('status', 'pending').select('*').maybeSingle();
  if (updated) await paidEmails(updated as Payment);
  return (updated as Payment) ?? { ...payment, status: 'paid' };
}

async function paidEmails(p: Payment) {
  const [mail, { site }] = await Promise.all([mailConfig(), getContent()]);
  const brand = `${site.name} ${site.nameAccent}`.trim();
  await Promise.allSettled([
    sendTo({ to: mail.notify, subject: `${p.test ? '[TEST] ' : ''}Payment received: ${money(p.amount_minor, p.currency)} from ${p.name || p.email}`, text: `${p.name || p.email} paid ${money(p.amount_minor, p.currency)} for "${p.description}" (${p.channel || 'Paystack'}).\nReference: ${p.reference}\n\nOpen in the dashboard: ${dashboardLink('/payments')}` }),
    p.email && sendTo({ to: p.email, subject: `Payment received — thank you`, text: `Hi ${p.name.split(' ')[0] || 'there'},\n\nWe've received your payment, thank you!\n\nAmount: ${money(p.amount_minor, p.currency)}\nFor: ${p.description}\nReference: ${p.reference}\n\nYour receipt (PDF):\n${siteBase()}/api/docs/invoice?r=${p.token}\n\n${mail.signature || brand}` }),
  ]);
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body, using the secret key of that mode (test or live). */
export function validWebhook(raw: string, signature: string | null) {
  if (!signature) return false;
  const b = Buffer.from(signature);
  return Object.values(paystackKeys()).filter(Boolean).some((key) => {
    const a = Buffer.from(createHmac('sha512', key).update(raw).digest('hex'));
    return a.length === b.length && timingSafeEqual(a, b);
  });
}
