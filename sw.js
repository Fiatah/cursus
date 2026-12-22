// Réseau d'abord : les mises à jour arrivent tout de suite ; la copie sert si le réseau manque.
const CACHE = 'cursus-v1';
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })));
});
