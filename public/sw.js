const VERSI = 'langkah-static-v1';
const STATIC = ['/offline.html','/icon-192.png','/icon-512.png','/icon-maskable.png','/apple-touch-icon.png','/favicon-32.png','/favicon.svg','/favicon.ico','/manifest.webmanifest'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSI).then(async cache => {
    for (const path of STATIC) {
      const response = await fetch(path, {credentials:'omit', cache:'reload'});
      if (!response.ok || response.headers.has('set-cookie')) throw new Error('Precache failed');
      await cache.put(path, response);
    }
  }));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('langkah-static-') && key !== VERSI) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET'
      || url.pathname.startsWith('/api/') || url.pathname === '/akses'
      || request.headers.has('authorization')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
    return;
  }
  // Vite currently emits stable entry names. Only genuinely hashed assets qualify.
  const hashed = /^\/assets\/.+[-.][a-zA-Z0-9_-]{8,}\.(js|css)$/.test(url.pathname);
  if (url.search || (!STATIC.includes(url.pathname) && !hashed)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSI);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;
    // Never cache a credential-bearing request or an authenticated response.
    const response = await fetch(new Request(request, {credentials:'omit'}));
    if (response.ok && !response.redirected && !response.headers.has('set-cookie')
        && !/private|no-store/i.test(response.headers.get('cache-control') || '')
        && (!hashed || /javascript|text\/css/.test(response.headers.get('content-type') || ''))) {
      await cache.put(url.pathname, response.clone());
    }
    return response;
  })());
});

self.addEventListener('notificationclick', event => {
  const id = event.notification.data?.reminder;
  event.notification.close();
  if (!['transaction','step','review','backup'].includes(id)) return;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const existing = clients.find(client => new URL(client.url).pathname === '/');
    if (existing) {
      await existing.focus();
      existing.postMessage({langkahReminder:id});
    } else {
      await self.clients.openWindow(id === 'transaction' ? '/?aksi=catat-transaksi' : '/?pengingat=' + id);
    }
  })());
});
