import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';

export const prerender = false;

const BOT = /bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|pingdom|curl|wget|python|fetch/i;

/** Counts a page view for Dashboard → Visitors. No cookies, no IP stored: just page, referring site and day. */
export const POST: APIRoute = async ({ request }) => {
  const ua = request.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua) || request.headers.get('purpose') === 'prefetch' || request.headers.get('sec-purpose')?.includes('prefetch')) {
    return new Response(null, { status: 204 });
  }
  try {
    const body = (await request.json().catch(() => ({}))) as { path?: string; ref?: string };
    const path = String(body.path || '/').split('?')[0].slice(0, 200);
    if (!path.startsWith('/') || /^\/(api|dashboard|embed|preview|pay)(\/|$)/.test(path)) return new Response(null, { status: 204 });
    const ref = String(body.ref || '').toLowerCase().replace(/^www\./, '').slice(0, 120);
    const db = serviceClient();
    if (db) await db.rpc('mm_track_view', { p_path: path, p_referrer: /^[a-z0-9.-]+$/.test(ref) ? ref : '' });
  } catch { /* never break the page over stats */ }
  return new Response(null, { status: 204 });
};
