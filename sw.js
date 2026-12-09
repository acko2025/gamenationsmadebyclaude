// War Of Nations offline cache. Bump VERSION (the build script does) to ship an update.
const VERSION = 'won-20261208224518';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png', 'ai.js', 'commands.js', 'data.js', 'extras.js', 'flags.js', 'histmaps.js', 'history.js', 'net.js', 'news.js', 'orgs.js', 'politics.js', 'province3d.js', 'realmaps.js', 'sim.js', 'ui.js', 'ui2.js', 'world.js', 'worlddata.js'];
const CDN = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(async c => {
    await c.addAll(CORE);
    for (const u of CDN) { try { await c.add(new Request(u, { mode: 'cors' })); } catch (err) { /* cached on first online use */ } }
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const cacheable = url.origin === location.origin || /(^|\.)(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname);
  if (!cacheable) return;
  const own = url.origin === location.origin;
  e.respondWith(caches.open(VERSION).then(async c => {
    // the game's own files: always the newest from the network when online, so they never mix versions;
    // the saved copy is only used offline. Libraries and fonts from CDNs never change: saved copy first.
    if (own) {
      try { const r = await fetch(req, { cache: 'no-cache' }); if (r && r.ok) { c.put(req, r.clone()); return r; } } catch (err) { /* offline */ }
      return (await c.match(req, { ignoreSearch: true })) || (url.pathname.endsWith('/') ? c.match('index.html') : Response.error());
    }
    const hit = await c.match(req);
    if (hit) return hit;
    const r = await fetch(req).catch(() => null);
    if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
    return r || Response.error();
  }));
});