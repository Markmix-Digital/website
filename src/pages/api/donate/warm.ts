import type { APIRoute } from 'astro';
import { getContent } from '../../../lib/content';
import { paymentsEnabled } from '../../../lib/paystack';

export const prerender = false;

/**
 * Called quietly when someone starts filling in the Donate (or Pay) form: it wakes the server up and
 * loads the settings, so pressing "Donate" a few seconds later answers straight away.
 */
export const GET: APIRoute = async () => {
  await Promise.all([getContent().catch(() => null), paymentsEnabled().catch(() => false)]);
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
};
