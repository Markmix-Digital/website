// MXPass cloud connector (optional, off by default in MXPass): /tools/mxpass/cloud.
// On Vercel it's served as a static file with the same headers (integrations/vercel-routes.mjs).
import type { APIRoute } from 'astro';
import html from '../../../vendor/mxpass/cloud.html?raw';
import { CLOUD_HEADERS } from '../../../../integrations/mxpass.mjs';

export const prerender = false;

export const GET: APIRoute = () => new Response(html, { headers: CLOUD_HEADERS });
