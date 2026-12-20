import { defineMiddleware } from 'astro:middleware';
import { isAdminToken } from './lib/admin-auth';
import { runPreview } from './lib/preview-scope';

// Dashboard previews: /preview/<any address>?t=… draws that address exactly as the live site does,
// with your unsaved changes on top. Admins only; never cached or indexed. Without a valid token it
// shows the not-found page. The dashboard shows these in its Live preview panel (also when it runs
// inside ctrl.lordbismark.me, which is why these pages may be shown in a frame there).
const PREVIEW = /^\/preview(\/.*)?$/;
const PREVIEW_HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export const onRequest = defineMiddleware(async (ctx, next) => {
  if (ctx.isPrerendered) return next();
  const preview = ctx.url.pathname.match(PREVIEW);
  if (!preview || ctx.request.method !== 'GET') return next();
  const token = ctx.url.searchParams.get('t') || '';
  if (!(await isAdminToken(token))) return ctx.rewrite('/404');
  const target = (preview[1] || '/').replace(/\/{2,}/g, '/');
  if (PREVIEW.test(target) || /^\/(api|_astro|dashboard|embed)(\/|$)/.test(target)) return ctx.rewrite('/404');
  return runPreview(token, async () => {
    const res = await ctx.rewrite(target);
    // Drawn in full here, so every part of the page reads the drafts.
    const body = await res.arrayBuffer();
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(PREVIEW_HEADERS)) headers.set(k, v);
    headers.delete('content-length');
    return new Response(body, { status: res.status, headers });
  });
});
