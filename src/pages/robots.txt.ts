import type { APIRoute } from 'astro';

export const prerender = false;

/** robots.txt with the full sitemap address (search engines need an absolute URL). */
export const GET: APIRoute = ({ site, url }) => {
  const base = (site?.href ?? url.origin).replace(/\/$/, '');
  return new Response(
    [
      'User-agent: *',
      'Allow: /',
      '# Share images must stay reachable for link previews',
      'Allow: /api/og',
      'Disallow: /api/',
      'Disallow: /dashboard',
      'Disallow: /embed/',
      'Disallow: /pay',
      '',
      `Sitemap: ${base}/sitemap-index.xml`,
      '',
    ].join('\n'),
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
};
