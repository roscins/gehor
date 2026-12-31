// Network first, so updates arrive; cache as the offline fallback.
const CACHE = 'gehor-12';
const FILES = ['./','index.html','style.css','manifest.webmanifest','js/glyphs.js','js/i18n.js','js/theory.js','js/staff.js','js/piano.js','js/audio.js','js/levels.js','fonts/jura-latin-500-normal.woff2','fonts/jura-latin-700-normal.woff2','fonts/cormorant-garamond-latin-700-normal.woff2','js/app.js','icons/logo.svg','icons/favicon-48.png','icons/maskable-512.png','icons/icon-180.png','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('gehor-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch:true})));
});
