// MXPass, the private offline password manager by Markmix Digital, served at /tools/mxpass.
// It runs on its own: the page comes from the MXPass repo unchanged (see scripts/sync-mxpass.mjs),
// with no site layout, scripts or analytics. Its assets live in public/tools/mxpass/ and its offline
// worker (public/tools/mxpass-sw.js) caches only those files, so it works without internet.
//
// On Vercel this route is never reached: integrations/mxpass.mjs serves the same page as a static
// file from the CDN (much faster). This copy is used by `astro dev`.
import type { APIRoute } from 'astro';
import html from '../../vendor/mxpass/index.html?raw';
import { MXPASS_HEADERS } from '../../../integrations/mxpass.mjs';

export const prerender = false;

export const GET: APIRoute = () => new Response(html, { headers: MXPASS_HEADERS });
