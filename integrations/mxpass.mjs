// Serves MXPass (/tools/mxpass) as a static file from Vercel's CDN instead of a server function,
// so it opens instantly: no cold start, and the page is cached at the edge worldwide.
//   • /tools/mxpass          → static copy of src/vendor/mxpass/index.html, with MXPass's strict security headers
//   • /tools/mxpass/assets/* → cached for a year (file names change whenever the content does)
// In `astro dev` the same page comes from src/pages/tools/mxpass.ts with the same headers.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// Privacy: the page may not contact any server at all (connect-src 'none').
export const MXPASS_CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

export const MXPASS_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': MXPASS_CSP,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Always check for a newer version (a tiny request); the offline worker makes repeat visits instant.
  'Cache-Control': 'public, max-age=0, must-revalidate',
};

export default function mxpass() {
  return {
    name: 'mxpass-static',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        const out = new URL('../.vercel/output/', import.meta.url);
        let config;
        try { config = JSON.parse(await readFile(new URL('config.json', out), 'utf8')); } catch { return; }
        await mkdir(new URL('static/tools/mxpass/', out), { recursive: true });
        await writeFile(new URL('static/tools/mxpass/index.html', out), await readFile(new URL('../src/vendor/mxpass/index.html', import.meta.url)));
        const rules = [
          { src: '^/tools/mxpass/assets/(.*)$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
          { src: '^/tools/mxpass/?$', dest: '/tools/mxpass/index.html', headers: MXPASS_HEADERS },
        ];
        config.routes = [...rules, ...(config.routes ?? [])];
        await writeFile(new URL('config.json', out), JSON.stringify(config, null, '\t'));
        logger.info('MXPass served as a static page at /tools/mxpass');
      },
    },
  };
}
