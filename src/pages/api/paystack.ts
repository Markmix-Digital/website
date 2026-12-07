import type { APIRoute } from 'astro';
import { validWebhook, confirm } from '../../lib/paystack';

export const prerender = false;

/**
 * Paystack webhook (Paystack → Settings → API Keys & Webhooks → Webhook URL: https://<site>/api/paystack).
 * Marks a payment as paid even if the customer closes the page before coming back.
 */
export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  if (!validWebhook(raw, request.headers.get('x-paystack-signature'))) return new Response('bad signature', { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event?.event === 'charge.success' && event.data?.reference) await confirm(String(event.data.reference));
  } catch (e) {
    console.error('[paystack webhook]', (e as Error).message);
  }
  return new Response('ok');
};
