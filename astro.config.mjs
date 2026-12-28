// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import preact from '@astrojs/preact';
import dashboardHost from './integrations/dashboard-host.mjs';
import vercelRoutes from './integrations/vercel-routes.mjs';
import securityHeaders from './integrations/security-headers.mjs';

// The site's public address: SITE_URL if set, otherwise Vercel's production address.
const site = process.env.SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://markmix-digital.vercel.app');

export default defineConfig({
  site,
  trailingSlash: 'never',
  // Keep source whitespace: compression was gluing words to inline links ("as<strong>").
  // Vercel serves everything gzip/brotli-compressed anyway.
  compressHTML: false,
  // Styles go inside each page instead of a separate file: one less round trip before the first paint
  // (the CSS is small, about 7 KB compressed).
  build: { format: 'file', inlineStylesheets: 'always' },

  // Content pages render on demand and are cached at Vercel's edge (ISR), so dashboard edits
  // go live within a minute while visitors still get instant cached pages.
  output: 'static',
  adapter: vercel({
    isr: {
      expiration: 60,
      // /pay shows a live payment status, so it's never cached.
      exclude: [/^\/api\/.+/, '/pay'],
      exposeErrBody: true,
      // Lets the dashboard's "Publish now" refresh cached pages instantly (optional).
      ...(process.env.ISR_BYPASS_TOKEN ? { bypassToken: process.env.ISR_BYPASS_TOKEN } : {}),
    },
  }),

  // Fast navigation without wasting data: links are fetched when hovered or touched (not every
  // link on screen). Chrome/Edge also prerender on hover via the speculation rules in Layout.astro.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },

  redirects: {
    '/index': '/',
    '/index.html': '/',
    '/portfolio': '/work',
    '/quote': '/contact',
  },


  integrations: [
    preact(), // only used by the dashboards
    vercelRoutes(), // headers for the dashboard package used by ctrl.lordbismark.me; old MXPass files → mxpass.vercel.app
    dashboardHost(), // serves the dashboard on its own subdomain when DASHBOARD_HOST is set
    securityHeaders(), // last: security headers go in front of every other route
  ],
});
