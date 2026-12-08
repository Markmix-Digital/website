// Deposit payment requests made from the pricing settings: used by the contact form ("pay now")
// and by Dashboard → Leads → "Send deposit link". Amounts are always worked out here, on the server.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Package, PricingSettings } from '../content/defaults';
import { defaults } from '../content/defaults';
import { priceView, fmt } from './pricing';
import { sendTo, mailConfig } from './api';
import { money, type Payment } from './paystack';

const norm = (s: string) => s.trim().toLowerCase();
export const findPackage = (pricing: PricingSettings, name: string): Package | undefined =>
  (pricing.oneTime ?? []).find((p) => norm(p.name) === norm(name || ''));

export interface DepositQuote { pkg: Package; amount: number; full: number; base: number; discountPercent: number; depositPercent: number; description: string }
export function depositFor(pricing: PricingSettings, name: string): DepositQuote | null {
  const pricingFull = { ...pricing, offers: { ...defaults.pricing.offers, ...(pricing.offers ?? {}) } };
  const pkg = findPackage(pricingFull, name);
  if (!pkg) return null;
  const v = priceView(pkg, 'one-time', pricingFull);
  if (!v.pay || !v.base) return null;
  const amount = v.deposit ?? v.pay;
  return { pkg, amount, full: v.pay, base: v.base, discountPercent: v.discountPercent, depositPercent: v.deposit ? v.depositPercent : 100,
    description: v.deposit ? `${pkg.name}: ${v.depositPercent}% deposit` : pkg.name };
}
/** Packages that can be paid for straight from the contact form. */
export const instantPackages = (pricing: PricingSettings) => {
  const offers = { ...defaults.pricing.offers, ...(pricing.offers ?? {}) };
  if (!offers.instant?.show) return [];
  return (pricing.oneTime ?? []).filter((p) => p.instantPay).map((p) => ({ name: p.name, q: depositFor(pricing, p.name) })).filter((x) => x.q);
};

export async function createDeposit(db: SupabaseClient, opts: { pricing: PricingSettings; packageName: string; leadId: string | null; name: string; email: string; createdBy?: string | null }) {
  const q = depositFor(opts.pricing, opts.packageName);
  if (!q) return { error: 'That package has no price set in Website → Pricing.' } as const;
  const { data, error } = await db.from('mm_payments').insert({
    lead_id: opts.leadId, name: opts.name, email: opts.email, description: q.description,
    amount_minor: Math.round(q.amount * 100), currency: 'GHS', created_by: opts.createdBy ?? null,
  }).select('*').single();
  if (error || !data) return { error: error?.message || 'Couldn’t make the payment link.' } as const;
  return { payment: data as Payment, quote: q } as const;
}

export async function emailDeposit(p: Payment, q: DepositQuote, base: string, currency: string, brand: string) {
  const mail = await mailConfig();
  const cur = currency || 'GH₵';
  const lines = [
    `Package: ${q.pkg.name}${q.pkg.details ? ` (${q.pkg.details})` : ''}`,
    q.discountPercent ? `Price: ${cur} ${fmt(q.full)} (was ${cur} ${fmt(q.base)}, ${q.discountPercent}% founding-client discount)` : `Price: ${cur} ${fmt(q.full)}`,
    q.depositPercent < 100 ? `Deposit to start (${q.depositPercent}%): ${money(p.amount_minor, p.currency)}\nBalance when your site goes live: ${cur} ${fmt(q.full - q.amount)}` : `Amount: ${money(p.amount_minor, p.currency)}`,
    `Reference: ${p.reference}`,
  ];
  return sendTo({
    to: p.email,
    subject: `Your payment link: ${p.description}`,
    text: `Hi ${p.name.split(' ')[0] || 'there'},\n\nThanks for choosing ${brand}! Here are the details:\n\n${lines.join('\n')}\n\nPay securely here (mobile money or card):\n${base}/pay?r=${p.token}\n\nInvoice (PDF): ${base}/api/docs/invoice?r=${p.token}\n\nAs soon as it's paid, we'll be in touch to get started.\n\n${mail.signature || brand}`,
  });
}
