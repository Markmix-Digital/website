import type { APIRoute } from 'astro';
import { corsFor, preflight, siteBase } from '../../../lib/api';
import { isAdminToken, bearer } from '../../../lib/admin-auth';
import { serviceClient } from '../../../lib/supabase';
import { getContent } from '../../../lib/content';
import { defaults } from '../../../content/defaults';
import { depositFor, createDeposit } from '../../../lib/deposit';
import { fill } from '../../../lib/pricing';
import { proposalPdf } from '../../../lib/pdf';
import { brandInfo } from '../../../lib/brand';

export const prerender = false;

/** Dashboard → Leads → "Proposal PDF": /api/docs/proposal?lead=<id>&package=<name> (staff only). */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const GET: APIRoute = async ({ request, url }) => {
  const cors = { ...corsFor(request), 'Access-Control-Expose-Headers': 'Content-Disposition' };
  const err = (msg: string, status: number) => new Response(JSON.stringify({ error: msg }), { status, headers: { 'Content-Type': 'application/json', ...cors } });
  if (!(await isAdminToken(bearer(request)))) return err('Unauthorized', 401);
  const db = serviceClient();
  if (!db) return err('Not configured', 503);
  const { data: lead } = await db.from('mm_leads').select('id,name,company,email,phone,message').eq('id', (url.searchParams.get('lead') || '').slice(0, 60)).maybeSingle();
  if (!lead) return err('Lead not found.', 404);
  const { pricing } = await getContent();
  const name = (url.searchParams.get('package') || '').slice(0, 120);
  const q = depositFor(pricing, name);
  if (!q) return err('That package has no price set in Website → Pricing.', 400);
  const o = { ...defaults.pricing.offers, ...(pricing.offers ?? {}) };

  // Payment link: reuse this lead's pending request for the same thing, or make one (not emailed).
  let pay = (await db.from('mm_payments').select('*').eq('lead_id', lead.id).eq('status', 'pending').eq('description', q.description).order('created_at', { ascending: false }).limit(1).maybeSingle()).data;
  if (!pay) { const made = await createDeposit(db, { pricing, packageName: q.pkg.name, leadId: lead.id, name: lead.name, email: lead.email }); pay = 'payment' in made ? made.payment : null; }

  const n = o.instalments.show ? Math.floor(parseFloat(o.instalments.count)) || 0 : 0;
  const pdf = await proposalPdf({
    brand: await brandInfo(), ref: `P-${String(lead.id).replace(/-/g, '').slice(0, 8).toUpperCase()}`, date: new Date(), validDays: 14,
    client: { name: lead.name, company: lead.company || '', email: lead.email, phone: lead.phone || '' },
    request: lead.message || '',
    pkg: { name: q.pkg.name, summary: q.pkg.summary || '', details: q.pkg.details || '', features: q.pkg.features || [], bonus: q.pkg.bonus || '' },
    currency: pricing.currency || 'GH₵', base: q.base, full: q.full, discountPercent: q.discountPercent, discountLabel: o.discount.label,
    deposit: q.depositPercent < 100 ? q.amount : null, depositPercent: q.depositPercent, instalments: n,
    terms: [...(o.terms ?? []).filter(Boolean), ...(o.deposit.show ? [fill(o.deposit.text, { percent: o.deposit.percent })] : [])],
    payUrl: pay ? `${siteBase()}/pay?r=${pay.token}` : '',
  });
  const file = `Markmix-Proposal-${(lead.company || lead.name).replace(/[^\w]+/g, '-').replace(/^-|-$/g, '')}.pdf`;
  return new Response(pdf as unknown as BodyInit, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${file}"`, 'Cache-Control': 'no-store', ...cors } });
};
