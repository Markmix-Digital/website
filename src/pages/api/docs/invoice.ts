import type { APIRoute } from 'astro';
import { paymentByToken } from '../../../lib/paystack';
import { invoicePdf } from '../../../lib/pdf';
import { brandInfo } from '../../../lib/brand';
import { siteBase } from '../../../lib/api';

export const prerender = false;

/** Invoice (or receipt, once paid) for a payment request: /api/docs/invoice?r=<private token>. */
export const GET: APIRoute = async ({ url }) => {
  const token = (url.searchParams.get('r') || '').trim();
  const p = /^[a-f0-9]{32}$/.test(token) ? await paymentByToken(token) : null;
  if (!p) return new Response('Not found', { status: 404 });
  const pdf = await invoicePdf({ brand: await brandInfo(), payment: p, payUrl: `${siteBase()}/pay?r=${p.token}` });
  const kind = p.status === 'paid' ? 'Receipt' : 'Invoice';
  return new Response(pdf as unknown as BodyInit, { headers: {
    'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="Markmix-${kind}-${p.reference}.pdf"`,
    'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex',
  } });
};
