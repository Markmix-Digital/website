import type { APIRoute } from 'astro';
import { paymentByToken, startCheckout, paymentsEnabled } from '../../../lib/paystack';
import { rateLimited, json } from '../../../lib/api';

export const prerender = false;

/**
 * "Pay now" on /pay. With JavaScript (the normal case) it answers with the code that opens the Paystack
 * popup right on the page. Without JavaScript it falls back to Paystack's own checkout page.
 */
export const POST: APIRoute = async ({ request, redirect, url }) => {
  const inline = request.headers.get('x-pay-inline') === '1';
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('r') ?? '');
  const back = (q: string) => (inline ? json({ error: q }, 400) : redirect(`/pay?r=${encodeURIComponent(token)}${q}`, 303));
  if (rateLimited(request, 'pay', 10)) return back('&e=busy');
  if (!(await paymentsEnabled())) return back('&e=off');
  const p = await paymentByToken(token);
  if (!p) return inline ? json({ error: 'missing' }, 404) : redirect('/pay', 303);
  if (p.status !== 'pending') return back('');
  try {
    const checkout = await startCheckout(p, `${url.origin}/pay?r=${p.token}`);
    return inline ? json({ accessCode: checkout.accessCode, reference: checkout.reference }) : redirect(checkout.url, 303);
  } catch (e) {
    console.error('[pay]', (e as Error).message);
    return back('&e=paystack');
  }
};
