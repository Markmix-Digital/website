// MXPass (the private, offline password manager by Markmix Digital) lives at /tools/mxpass on this site only.
//
// Security headers for its two pages, shared by:
//   • src/pages/tools/mxpass.ts and src/pages/tools/mxpass/cloud.ts (used by `astro dev`)
//   • integrations/vercel-routes.mjs, which serves both pages as static files from Vercel's CDN
//     (fast: no server start-up) with exactly these headers.

const common = {
  'Content-Type': 'text/html; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=(), interest-cohort=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  // Always check for a newer version (a tiny request); MXPass's offline worker makes repeat visits instant.
  'Cache-Control': 'public, max-age=0, must-revalidate',
};

// Privacy: the app page may reach only lordbismark.me, for update checks the user turned on (version +
// platform, once a day) and feedback they send. Vault data never goes anywhere. Optional cloud storage
// (off by default) runs in the separate connector page, the only frame it may load.
export const MXPASS_HEADERS = {
  ...common,
  'Content-Security-Policy': [
    "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'", "img-src 'self' data: blob:",
    "font-src 'self'", "connect-src https://lordbismark.me", "frame-src 'self'", "worker-src 'self'", "manifest-src 'self'",
    "base-uri 'none'", "form-action 'none'", "object-src 'none'", "frame-ancestors 'none'",
  ].join('; '),
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

// Cloud connector: moves the encrypted vault file to and from the user's own Dropbox / Google Drive /
// OneDrive / WebDAV account, only when they turn cloud storage on.
export const CLOUD_HEADERS = {
  ...common,
  'Content-Security-Policy': [
    "default-src 'none'", "script-src 'self'", "style-src 'self'",
    'connect-src https: http://localhost:* http://127.0.0.1:*',
    "base-uri 'none'", "form-action 'none'", "object-src 'none'", "frame-ancestors 'self'",
  ].join('; '),
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Robots-Tag': 'noindex',
};
