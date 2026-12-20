import type { APIRoute } from 'astro';
import { validWebhook, confirm } from '../../lib/paystack';
import { confirmDonation } from '../../lib/donations';

export const prerender = false;

/**
 * Paystack webhook (Paystack → Settings → API Keys & Webhooks → Webhook URL: https://<site>/api/paystack).
 * Marks a payment or donation as paid even if the customer closes the page before it finishes.
 */
export const POST: APIRoute = async ({ request }) => {
  const raw = await request.text();
  if (!validWebhook(raw, request.headers.get('x-paystack-signature'))) return new Response('bad signature', { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event?.event === 'charge.success' && event.data?.reference) {
      const ref = String(event.data.reference);
      // Donations (MMD-…) and payment requests (MMX-…) are checked separately.
      if (ref.startsWith('MMD-') || event.data?.metadata?.kind === 'donation') await confirmDonation(ref);
      else await confirm(ref);
    }
  } catch (e) {
    console.error('[paystack webhook]', (e as Error).message);
  }
  return new Response('ok');
};
