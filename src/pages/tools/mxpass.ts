// MXPass, the private offline password manager by Markmix Digital: /tools/mxpass (only here).
// The page comes from the MXPass repo unchanged (scripts/sync-mxpass.mjs), with no site layout,
// scripts or analytics. Assets: public/tools/mxpass/. Offline worker: public/tools/mxpass-sw.js.
// On Vercel this page is served as a static file with the same headers (integrations/vercel-routes.mjs).
import type { APIRoute } from 'astro';
import html from '../../vendor/mxpass/index.html?raw';
import { MXPASS_HEADERS } from '../../../integrations/mxpass.mjs';

export const prerender = false;

export const GET: APIRoute = () => new Response(html, { headers: MXPASS_HEADERS });
