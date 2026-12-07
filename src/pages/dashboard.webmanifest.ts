import type { APIRoute } from 'astro';

export const prerender = false;

/** Install the dashboard as an app on your phone or computer. */
export const GET: APIRoute = async () => {
  const manifest = {
    name: 'Markmix Digital dashboard',
    short_name: 'Dashboard',
    id: '/dashboard',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#070a12',
    theme_color: '#070a12',
    icons: [
      { src: '/icon-dashboard-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-dashboard-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-dashboard-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Leads', url: '/dashboard/leads' },
      { name: 'Work', url: '/dashboard/work' },
    ],
  };
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'public, max-age=3600' },
  });
};
