// Extra Vercel routing rules, answered at the edge before any page loads.
//
// Lets ctrl.lordbismark.me load the packaged Markmix dashboard (public/embed/, built by vite.embed.config.mjs):
//   • CORS, because the browser fetches it from another site as a JavaScript module
//   • md.js / md.css (fixed names) are re-checked on every visit, so a deploy shows up at once
//   • chunks/ and assets/ have fingerprinted names, so they're cached for a year
import { readFile, writeFile } from 'node:fs/promises';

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
          // MXPass moved to mxpass.vercel.app. Its old offline worker here must always be re-checked, so
          // browsers pick up the replacement that removes it (public/tools/mxpass-sw.js).
          { src: '^/tools/mxpass-sw\\.js$', headers: { 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/tools/mxpass' }, continue: true },
          { src: '^/tools/mxpass/(assets/.*|cloud/?|cloud\\.html|manifest\\.webmanifest)$', status: 308, headers: { Location: 'https://mxpass.vercel.app/' } },
          { src: '^/embed/(chunks|assets)/(.*)$', headers: { ...cors, 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
          { src: '^/embed/md\\.(js|css)$', headers: { ...cors, 'Cache-Control': 'public, max-age=0, must-revalidate' }, continue: true },
        ];
        config.routes = [...rules, ...(config.routes ?? [])];
        await writeFile(file, JSON.stringify(config, null, '\t'));
        logger.info('Routes: dashboard package at /embed/md.js (for ctrl.lordbismark.me/md); old MXPass files → mxpass.vercel.app');
      },
    },
  };
}
