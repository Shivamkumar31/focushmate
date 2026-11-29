const base = self.registration.scope;
const cacheName = 'focusmate:' + base + ':3';
const files = ['./','./index.html','./app.js','./planner.js','./style.css','./vendor/react.js','./manifest.webmanifest','./icons/192.png','./icons/512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(cacheName).then(c => c.addAll(files)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('focusmate:' + base + ':') && key !== cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  e.respondWith(caches.open(cacheName).then(async c => (await c.match(e.request)) || fetch(e.request)));
});
self.addEventListener('notificationclick', e => {
  const data = e.notification.data || {};
  e.notification.close();
  e.waitUntil((async () => {
    if (e.action === 'open-link' && data.link && data.expiresAt > Date.now()) {
      const link = new URL(data.link);
      if (link.protocol === 'https:' || link.protocol === 'http:') {
        await self.clients.openWindow(link.href);
        return;
      }
    }
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const app = tabs.find(tab => tab.url === base || tab.url === base + 'index.html');
    if (e.action === 'complete' && data.itemId) {
      if (app) { await app.focus(); app.postMessage({type:'complete',itemId:data.itemId}); }
      else {
        const target = new URL(base);
        target.searchParams.set('complete',data.itemId);
        await self.clients.openWindow(target.href);
      }
    } else if (app) { await app.focus(); app.postMessage({type:'dashboard'}); }
    else await self.clients.openWindow(base);
  })());
});
