import type { APIRoute } from 'astro';
import { getProjects, listPages } from '../lib/content';

export const prerender = false;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Every public page, so search engines find new projects quickly. */
export const GET: APIRoute = async ({ site, url }) => {
  const base = (site?.href ?? url.origin).replace(/\/$/, '');
  const [projects, pages] = await Promise.all([getProjects(), listPages()]);
  const entries: { loc: string; lastmod?: string; image?: string }[] = [
    { loc: '/' }, { loc: '/services' }, { loc: '/work' }, { loc: '/pricing' }, { loc: '/about' }, { loc: '/contact' }, { loc: '/tools' },
    ...['mxpass', 'qr-code-generator', 'file-converter', 'zip-creator', 'zip-extractor', 'age-calculator'].map((t) => ({ loc: `/tools/${t}` })),
    ...projects.map((p) => ({ loc: `/work/${p.slug}`, lastmod: p.updated_at?.slice(0, 10), image: p.cover_url || undefined })),
    ...pages.filter((p) => !p.noindex).map((p) => ({ loc: `/${p.slug}`, lastmod: p.updated_at?.slice(0, 10) })),
  ];
  const body = entries.map((e) => `  <url><loc>${esc(base + e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}${e.image ? `<image:image><image:loc>${esc(e.image)}</image:loc></image:image>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
