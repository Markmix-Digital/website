// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import preact from '@astrojs/preact';
import dashboardHost from './integrations/dashboard-host.mjs';
import mxpass from './integrations/mxpass.mjs';

// The site's public address: SITE_URL if set, otherwise Vercel's production address.
const site = process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://markmix-digital.vercel.app');

export default defineConfig({
  site,
  trailingSlash: 'never',
  // Keep source whitespace: compression was gluing words to inline links ("as<strong>").
  // Vercel serves everything gzip/brotli-compressed anyway.
  compressHTML: false,
  build: { format: 'file' },

  // Content pages render on demand and are cached at Vercel's edge (ISR), so dashboard edits
  // go live within a minute while visitors still get instant cached pages.
  output: 'static',
  adapter: vercel({
    isr: {
      expiration: 60,
      exclude: [/^\/api\/.+/],
      exposeErrBody: true,
      // Lets the dashboard's "Publish now" refresh cached pages instantly (optional).
      ...(process.env.ISR_BYPASS_TOKEN ? { bypassToken: process.env.ISR_BYPASS_TOKEN } : {}),
    },
  }),

  // Instant navigation: prefetch every link as it scrolls into view, and in
  // Chromium browsers fully prerender it (Speculation Rules) so the click is immediate.
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
  experimental: { clientPrerender: true },

  redirects: {
    '/index': '/',
    '/index.html': '/',
    '/portfolio': '/work',
    '/quote': '/contact',
  },


  integrations: [
    preact(), // only used by the dashboards
    mxpass(), // /tools/mxpass as a fast static page
    dashboardHost(), // serves the dashboard on its own subdomain when DASHBOARD_HOST is set
  ],
});
