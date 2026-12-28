// MXPass has moved to https://mxpass.vercel.app.
// This replaces the offline copy MXPass used to install here: it deletes MXPass's cached files,
// removes itself, and reloads open MXPass tabs so they show the "MXPass has moved" page.
// Vaults saved in this browser are NOT touched: that page lets people download them.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (/^mxpass-/.test(k)) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
