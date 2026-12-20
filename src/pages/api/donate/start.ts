import type { APIRoute } from 'astro';
import { json, rateLimited, readBody } from '../../../lib/api';
import { startDonation, DonateError } from '../../../lib/donations';

export const prerender = false;

/** The Donate button: saves the donation and returns the code that opens the Paystack popup on the page. */
export const POST: APIRoute = async ({ request }) => {
  if (rateLimited(request, 'donate', 12)) return json({ error: 'Too many attempts. Please wait a few minutes and try again.' }, 429);
  try {
    return json(await startDonation(await readBody(request)));
  } catch (e) {
    if (e instanceof DonateError) return json({ error: e.message }, 400);
    console.error('[donate start]', (e as Error).message);
    return json({ error: 'We couldn’t reach the payment service just now. Please try again in a minute.' }, 502);
  }
};
