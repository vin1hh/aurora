const cacheName = 'aurora-build-0.7';
const assets = ['./', './index.html', './manifest.json', './icon-96.png', './icon-192.png?v=0.5', './icon-512.png?v=0.5'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map(path => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name !== cacheName && (
      name === 'meudia-v3' || name === 'aurora-v4' || name.startsWith('aurora-build-')
    )).map(name => caches.delete(name)));
    await clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok) {
        const copy = response.clone();
        await caches.open(cacheName).then(cache => cache.put(request, copy)).catch(() => {});
      }
      return response;
    } catch {
      return (await caches.match(request, { cacheName })) || Response.error();
    }
  })());
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>l[0]?l[0].focus():clients.openWindow('./')))});
