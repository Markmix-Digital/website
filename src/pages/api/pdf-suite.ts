import type { APIRoute } from 'astro';
import { getContent } from '../../lib/content';

export const prerender = false;

/**
 * Settings for Markmix PDF Suite's landing page (Dashboard → PDF Suite), read by
 * markmixpdf.vercel.app and the desktop app. Public, read-only, and holds no private data.
 */
export const GET: APIRoute = async () => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    // Cached at Vercel's edge for a minute; a slightly old copy is fine while a new one loads.
    'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600',
  };
  try {
    const c = await getContent();
    return new Response(JSON.stringify({ ...c.pdfsuite, ...c.pdfsuite_tools }), { headers });
  } catch {
    return new Response(JSON.stringify({ error: 'unavailable' }), { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
};

export const OPTIONS: APIRoute = async () => new Response(null, {
  status: 204,
  headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '86400' },
});
