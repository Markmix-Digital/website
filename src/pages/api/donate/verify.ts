import type { APIRoute } from 'astro';
import { json, rateLimited, readBody, clean } from '../../../lib/api';
import { confirmDonation } from '../../../lib/donations';

export const prerender = false;

/** After the popup says "paid": the server checks with Paystack before the page says thank you. */
export const POST: APIRoute = async ({ request }) => {
  if (rateLimited(request, 'donate-verify', 30)) return json({ error: 'busy' }, 429);
  const { reference } = await readBody(request);
  try {
    const d = await confirmDonation(clean(reference, 60));
    return json({ status: d?.status ?? 'unknown' });
  } catch (e) {
    console.error('[donate verify]', (e as Error).message);
    return json({ status: 'pending' });
  }
};
