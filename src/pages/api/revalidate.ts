import type { APIRoute } from 'astro';
import { serviceClient } from '../../lib/supabase';
import { listPages } from '../../lib/content';
import { corsJson, preflight } from '../../lib/api';
import { isAdminToken, bearer } from '../../lib/admin-auth';

export const prerender = false;

/**
 * "Publish now" from the dashboard: refreshes every cached page immediately
 * instead of waiting for the 60-second cache to expire.
 * Needs ISR_BYPASS_TOKEN (any random string of 32+ characters) set in Vercel.
 */
export const OPTIONS: APIRoute = ({ request }) => preflight(request);
export const POST: APIRoute = async ({ request, site }) => {
  const json = (body: unknown, status = 200) => corsJson(request, body, status);
  if (!(await isAdminToken(bearer(request)))) return json({ error: 'Unauthorized' }, 401);
  const origin = new URL(request.url).origin || site?.origin || '';
  const token = import.meta.env.ISR_BYPASS_TOKEN as string | undefined;
  if (!token) return json({ ok: false, error: 'not-configured' }, 200);
  const db = serviceClient();
  if (!db) return json({ error: 'Not configured' }, 503);
  const [pages, { data: projects }] = await Promise.all([listPages(), db.from('mm_projects').select('slug')]);
  const paths = [...new Set([
    '/', '/services', '/work', '/pricing', '/about', '/contact', '/tools', '/donate', '/404', '/sitemap-index.xml', '/site.webmanifest',
    ...pages.map((p) => `/${p.slug}`),
    ...(projects ?? []).map((p: { slug: string }) => `/work/${p.slug}`),
  ])];
  const results = await Promise.allSettled(paths.map((p) => fetch(origin + p, { headers: { 'x-prerender-revalidate': token }, redirect: 'manual' })));
  return json({ ok: true, refreshed: results.filter((r) => r.status === 'fulfilled').length, total: paths.length });
};
