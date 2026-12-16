/* TurnajPro – service worker: aplikácia funguje aj offline */
const CACHE = 'turnajpro-v44';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png', './whistle.wav'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  // iba vlastné súbory a známe CDN – databázu na synchronizáciu nikdy necachovať
  if (url.origin !== self.location.origin && !['cdn.tailwindcss.com','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) return;
  // stránka: najprv sieť (aby prišli aktualizácie), ak nie je, tak cache
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req,{cache:'no-cache'}).then(async r => { if(r.ok){const copy=r.clone();await caches.open(CACHE).then(c => c.put('./index.html',copy)).catch(()=>{});} return r; })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // vlastné súbory (aj sync-config.js): najprv sieť, potom cache
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => caches.match(req)));
    return;
  }
  // ostatné (ikony, Tailwind, SheetJS, písma): z cache, na pozadí obnoviť
  e.respondWith(caches.match(req).then(hit => {
    const net = fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
