// Terminālis — bezsaistes kešatmiņa. Dati glabājas pārlūkā, ne šeit.
const CACHE = 'terminalis-v5.2.0';
const CORE = ['./', './index.html', './logo.svg', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // API pieprasījumi (Crossref, Open Library) — vienmēr tīklā
  if (/crossref\.org|openlibrary\.org/.test(url.hostname)) return;
  // Lapa: vispirms tīkls (lai saņemtu jauno versiju), bezsaistē — kešs
  if (req.mode === 'navigate' || url.pathname.endsWith('index.html')) {
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  // Pārējais (ikonas, PDF/DOCX bibliotēkas no cdnjs): kešs, tad tīkls
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok && (url.origin === location.origin || url.hostname === 'cdnjs.cloudflare.com')) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
    return r;
  })));
});
