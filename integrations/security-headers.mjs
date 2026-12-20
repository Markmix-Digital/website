import { readFile, writeFile } from 'node:fs/promises';

// Security headers for every page of the Markmix Digital site: the first rule in Vercel's routing table.
// (This integration is listed last in astro.config.mjs so nothing is put in front of it.) Checked with https://securityheaders.com.
//
// Left out: /tools/mxpass (MXPass has its own, stricter headers in mxpass.mjs) and /embed/ (the dashboard
// package that ctrl.lordbismark.me loads as a script from another site).

export function contentSecurityPolicy() {
  const turnstile = 'https://challenges.cloudflare.com'; // the "I'm human" check on forms
  // Paystack's payment popup (Donate page and /pay): its script, its secure checkout frame and its API.
  const paystackScript = 'https://js.paystack.co';
  const paystack = 'https://*.paystack.co https://*.paystack.com';
  return [
    "default-src 'self'",
    // Astro puts small scripts inside pages (and dashboard pages can have their own), hence 'unsafe-inline'.
    `script-src 'self' 'unsafe-inline' ${turnstile} ${paystackScript}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' blob: https:",
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.pwnedpasswords.com ${turnstile} ${paystack}`,
    `frame-src 'self' ${turnstile} ${paystack}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    // Without JavaScript, "Pay now" falls back to Paystack's secure checkout page.
    "form-action 'self' https://checkout.paystack.com",
    "frame-ancestors 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export const SECURITY_HEADERS = {
  'Content-Security-Policy': contentSecurityPolicy(),
  'X-Frame-Options': 'SAMEORIGIN',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.paystack.com"), usb=(), serial=(), bluetooth=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
};

/** First routing rule: every path except MXPass, the dashboard package and dashboard previews. */
export const securityRule = () => ({ src: '^/(?!tools/mxpass(?:/|$)|embed/|preview(?:/|$)).*$', headers: SECURITY_HEADERS, continue: true });

/**
 * Dashboard previews (/preview/…): the same headers, except they may be shown inside the dashboard's
 * Live preview panel, also when that dashboard runs inside ctrl.lordbismark.me. Never indexed.
 */
const PREVIEW_FRAMERS = "'self' https://ctrl.lordbismark.me https://lordbismark.me";
export const previewRule = () => {
  const { 'X-Frame-Options': _drop, ...rest } = SECURITY_HEADERS;
  return {
    src: '^/preview(?:/.*)?$',
    headers: { ...rest, 'Content-Security-Policy': contentSecurityPolicy().replace("frame-ancestors 'self'", `frame-ancestors ${PREVIEW_FRAMERS}`), 'X-Robots-Tag': 'noindex, nofollow' },
    continue: true,
  };
};

export default function securityHeaders() {
  return {
    name: 'security-headers',
    hooks: {
      'astro:build:done': async ({ logger }) => {
        const file = new URL('../.vercel/output/config.json', import.meta.url);
        let config;
        try { config = JSON.parse(await readFile(file, 'utf8')); } catch { return; }
        config.routes = [securityRule(), previewRule(), ...(config.routes ?? [])];
        await writeFile(file, JSON.stringify(config, null, '\t'));
        logger.info('Security headers added to every page.');
      },
    },
  };
}
