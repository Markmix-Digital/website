// Extra Vercel routing rules, answered at the edge before any page loads.
//
// 1. MXPass (/tools/mxpass and its cloud connector) served as static files from the CDN with their
//    security headers, and its fingerprinted files cached for a year.
//
// 2. Lets ctrl.lordbismark.me load the packaged Markmix dashboard (public/embed/, built by vite.embed.config.mjs):
//   • CORS, because the browser fetches it from another site as a JavaScript module
//   • md.js / md.css (fixed names) are re-checked on every visit, so a deploy shows up at once
//   • chunks/ and assets/ have fingerprinted names, so they're cached for a year
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { MXPASS_HEADERS, CLOUD_HEADERS } from './mxpass.mjs';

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
          { src: '^/tools/mxpass/assets/(.*)$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
          { src: '^/tools/mxpass/?$', dest: '/tools/mxpass/index.html', headers: MXPASS_HEADERS },
          { src: '^/tools/mxpass/cloud/?$', dest: '/tools/mxpass/cloud.html', headers: CLOUD_HEADERS },
          { src: '^/embed/(chunks|assets)/(.*)$', headers: { ...cors, 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
          { src: '^/embed/md\\.(js|css)$', headers: { ...cors, 'Cache-Control': 'public, max-age=0, must-revalidate' }, continue: true },
        ];
        const out = new URL('../.vercel/output/static/tools/mxpass/', import.meta.url);
        await mkdir(out, { recursive: true });
        for (const name of ['index.html', 'cloud.html']) {
          await writeFile(new URL(name, out), await readFile(new URL(`../src/vendor/mxpass/${name}`, import.meta.url)));
        }
        config.routes = [...rules, ...(config.routes ?? [])];
        await writeFile(file, JSON.stringify(config, null, '\t'));
        logger.info('Routes: /tools/mxpass served statically; dashboard package at /embed/md.js (for ctrl.lordbismark.me/md)');
      },
    },
  };
}
