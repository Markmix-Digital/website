import type { APIRoute } from 'astro';
import { getProjects, listPages } from '../lib/content';
import { publicClient, serviceClient } from '../lib/supabase';

export const prerender = false;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** When each dashboard section was last saved. */
async function settingsDates(): Promise<Record<string, string>> {
  try {
    const db = publicClient() ?? serviceClient();
    const { data } = (await db?.from('mm_settings').select('key,updated_at')) ?? { data: [] };
    return Object.fromEntries(((data ?? []) as { key: string; updated_at: string }[]).map((r) => [r.key, r.updated_at]));
  } catch {
    return {};
  }
}

/** Every public page, so search engines find new projects quickly. */
export const GET: APIRoute = async ({ site, url }) => {
  const base = (site?.href ?? url.origin).replace(/\/$/, '');
  const [projects, pages, saved] = await Promise.all([getProjects(), listPages(), settingsDates()]);
  // When each page last changed (from when its dashboard section was saved), so search engines
  // recrawl what's new first. Left out when unknown.
  const day = (...d: (string | null | undefined)[]) => d.filter(Boolean).sort().pop()?.slice(0, 10) || undefined;
  const work = projects.map((p) => p.updated_at);
  const entries: { loc: string; lastmod?: string; image?: string }[] = [
    { loc: '/', lastmod: day(saved.home, saved.site, saved.testimonials, saved.process, saved.faq, ...work) },
    { loc: '/services', lastmod: day(saved.services) }, { loc: '/work', lastmod: day(saved.work_page, ...work) },
    { loc: '/pricing', lastmod: day(saved.pricing) }, { loc: '/about', lastmod: day(saved.about) },
    { loc: '/contact', lastmod: day(saved.contact) }, { loc: '/tools', lastmod: day(saved.tools) }, { loc: '/donate', lastmod: day(saved.donate) },
    ...['mxpass', 'qr-code-generator', 'file-converter', 'zip-creator', 'zip-extractor', 'age-calculator'].map((t) => ({ loc: `/tools/${t}` })),
    ...projects.map((p) => ({ loc: `/work/${p.slug}`, lastmod: p.updated_at?.slice(0, 10), image: p.cover_url || undefined })),
    ...pages.filter((p) => !p.noindex).map((p) => ({ loc: `/${p.slug}`, lastmod: p.updated_at?.slice(0, 10) })),
  ];
  const body = entries.map((e) => `  <url><loc>${esc(base + e.loc)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}${e.image ? `<image:image><image:loc>${esc(e.image)}</image:loc></image:image>` : ''}</url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
