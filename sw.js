/* تحدي الجمعة app service worker · by Abdelaziz Alkindi
   Pages and data: network first (daily updates show up right away), cache only when offline.
   Fonts: cache first. Firebase and other sites: not touched. */
const V = 'fc-app-v1';
const CORE = ['./', 'app.js', 'fcnet.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fc-') && k !== V && k !== 'fc-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const SCOPE = new URL(self.registration.scope);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.host === 'fonts.googleapis.com' || u.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open('fc-fonts').then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (u.origin !== SCOPE.origin || !u.pathname.startsWith(SCOPE.pathname) || u.pathname.includes('/ek-a380/')) return;
  if (r.headers.get('accept') === 'text/event-stream') return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok && res.type === 'basic') { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r, {ignoreSearch: r.mode === 'navigate'}).then(hit => hit || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
