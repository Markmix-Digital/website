// Extra Vercel routing rules, answered at the edge before any page loads.
//
// 1. MXPass lives on lordbismark.me: old Markmix links to /tools/mxpass go there.
//
// 2. Lets ctrl.lordbismark.me load the packaged Markmix dashboard (public/embed/, built by vite.embed.config.mjs):
//   • CORS, because the browser fetches it from another site as a JavaScript module
//   • md.js / md.css (fixed names) are re-checked on every visit, so a deploy shows up at once
//   • chunks/ and assets/ have fingerprinted names, so they're cached for a year
import { readFile, writeFile } from 'node:fs/promises';

export const MXPASS_URL = 'https://lordbismark.me/mxpass';

export default function vercelRoutes() {
  return {
    name: 'vercel-routes',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        const file = new URL('../.vercel/output/config.json', import.meta.url);
        let config;
        try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
        const cors = { 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Robots-Tag': 'noindex' };
        const rules = [
          { src: '^/tools/mxpass/?$', status: 308, headers: { Location: MXPASS_URL } },
          { src: '^/tools/mxpass/(.+)$', status: 308, headers: { Location: 'https://lordbismark.me/tools/mxpass/$1' } },
          { src: '^/embed/(chunks|assets)/(.*)$', headers: { ...cors, 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
          { src: '^/embed/md\\.(js|css)$', headers: { ...cors, 'Cache-Control': 'public, max-age=0, must-revalidate' }, continue: true },
        ];
        config.routes = [...rules, ...(config.routes ?? [])];
        await writeFile(file, JSON.stringify(config, null, '\t'));
        logger.info('Routes: /tools/mxpass → lordbismark.me; dashboard package at /embed/md.js (for ctrl.lordbismark.me/md)');
      },
    },
  };
}
