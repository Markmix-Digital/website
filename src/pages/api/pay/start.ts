import type { APIRoute } from 'astro';
import { paymentByToken, startCheckout, paymentsEnabled } from '../../../lib/paystack';
import { rateLimited } from '../../../lib/api';

export const prerender = false;

/** "Pay now" on /pay: sends the visitor to Paystack's secure checkout. */
export const POST: APIRoute = async ({ request, redirect, url }) => {
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('r') ?? '');
  const back = (q: string) => redirect(`/pay?r=${encodeURIComponent(token)}${q}`, 303);
  if (rateLimited(request, 'pay', 10)) return back('&e=busy');
  if (!paymentsEnabled()) return back('&e=off');
  const p = await paymentByToken(token);
  if (!p) return redirect('/pay', 303);
  if (p.status !== 'pending') return back('');
  try {
    return redirect(await startCheckout(p, `${url.origin}/pay?r=${p.token}`), 303);
  } catch (e) {
    console.error('[pay]', (e as Error).message);
    return back('&e=paystack');
  }
};
