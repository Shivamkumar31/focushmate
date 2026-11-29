const base = self.registration.scope;
const cacheName = 'focusmate:' + base + ':2';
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
  e.notification.close();
  e.waitUntil((async () => {
    const tabs = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const app = tabs.find(tab => tab.url === base || tab.url === base + 'index.html');
    if (app) { await app.focus(); app.postMessage({type:'dashboard'}); }
    else await self.clients.openWindow(base);
  })());
});
