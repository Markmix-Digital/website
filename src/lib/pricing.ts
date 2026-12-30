import type { Package, PricingSettings } from '../content/defaults';

/** "1,200" / "GH₵1200" → 1200; blank or no digits → null (shown as "Custom quote"). */
export function priceNumber(price: string | undefined | null): number | null {
  const n = parseFloat(String(price ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}
export const fmt = (n: number) => Math.round(n).toLocaleString('en-GH');
const pct = (s: string | undefined) => { const n = parseFloat(String(s ?? '')); return Number.isFinite(n) && n > 0 && n < 100 ? n : 0; };
/** Fills {percent}, {count} and {spots} in offer texts. */
export const fill = (text: string, vars: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

export type Group = 'one-time' | 'monthly';
export interface PriceView {
  base: number | null;
  /** Price after the founding-client discount (null when no discount applies). */
  discounted: number | null;
  /** What the client pays: discounted price if there is one. */
  pay: number | null;
  /** Deposit to start (one-time projects only). */
  deposit: number | null;
  discountPercent: number;
  depositPercent: number;
}

/** The founding-client discount for one package: its own % if set (0 = none), otherwise the main % when the
 *  offer applies to its group. Nothing while the offer is switched off. */
export function packageDiscount(p: Package, group: Group, pricing: PricingSettings): number {
  const d = pricing.offers?.discount;
  if (!d?.show) return 0;
  const own = String(p.discount ?? '').trim();
  if (own !== '') return pct(own);
  return d.appliesTo === 'all' || d.appliesTo === group ? pct(d.percent) : 0;
}

/** The discounts packages get right now (zeros left out). */
export function activeDiscounts(pricing: PricingSettings): number[] {
  return [...(pricing.oneTime ?? []).map((p) => packageDiscount(p, 'one-time', pricing)), ...(pricing.monthly ?? []).map((p) => packageDiscount(p, 'monthly', pricing))].filter((n) => n > 0);
}

/** {percent} for the offer text: the one discount if every discounted package shares it, else "up to" the biggest. */
export function discountWording(pricing: PricingSettings): string {
  const all = activeDiscounts(pricing);
  if (!all.length) return '';
  const max = Math.max(...all);
  return all.every((n) => n === max) ? String(max) : `up to ${max}`;
}

export function priceView(p: Package, group: Group, pricing: PricingSettings): PriceView {
  const o = pricing.offers;
  const base = priceNumber(p.price);
  const discountPercent = packageDiscount(p, group, pricing);
  const discounted = base && discountPercent ? Math.round(base * (1 - discountPercent / 100)) : null;
  const pay = discounted ?? base;
  const depositPercent = o?.deposit?.show ? pct(o.deposit.percent) : 0;
  const deposit = pay && group === 'one-time' && depositPercent ? Math.round(pay * depositPercent / 100) : null;
  return { base, discounted, pay, deposit, discountPercent, depositPercent };
}

/** Ready-made payment requests for the dashboard's Payments section. */
export function paymentPresets(pricing: PricingSettings): { label: string; description: string; amount: number }[] {
  const out: { label: string; description: string; amount: number }[] = [];
  const cur = pricing.currency || 'GH₵';
  for (const p of pricing.oneTime ?? []) {
    const v = priceView(p, 'one-time', pricing);
    if (!v.pay) continue;
    if (v.deposit) {
      out.push({ label: `${p.name}: ${v.depositPercent}% deposit (${cur} ${fmt(v.deposit)})`, description: `${p.name}: ${v.depositPercent}% deposit`, amount: v.deposit });
      out.push({ label: `${p.name}: balance (${cur} ${fmt(v.pay - v.deposit)})`, description: `${p.name}: balance`, amount: v.pay - v.deposit });
    }
    out.push({ label: `${p.name}: full price (${cur} ${fmt(v.pay)})`, description: p.name, amount: v.pay });
    const n = pricing.offers?.instalments?.show ? Math.floor(parseFloat(pricing.offers.instalments.count)) : 0;
    if (n >= 2) out.push({ label: `${p.name}: 1 of ${n} instalments (${cur} ${fmt(v.pay / n)})`, description: `${p.name}: instalment 1 of ${n}`, amount: Math.round(v.pay / n) });
  }
  for (const p of pricing.monthly ?? []) {
    const v = priceView(p, 'monthly', pricing);
    if (v.pay) out.push({ label: `${p.name}: one month (${cur} ${fmt(v.pay)})`, description: `${p.name}: monthly`, amount: v.pay });
  }
  return out;
}
