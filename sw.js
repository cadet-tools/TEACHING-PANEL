// WriteVibe — bezsaistes kešatmiņa. Dati glabājas pārlūkā, ne šeit.
const CACHE = 'writevibe-v6.38';
const CORE = ['./', './index.html', './config.js', './privacy.html', './logo.svg', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon-maskable-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // API pieprasījumi (Crossref, Open Library) — vienmēr tīklā
  if (/crossref\.org|openlibrary\.org|googleapis\.com|google\.com|googletagmanager\.com|google-analytics\.com|googleusercontent\.com/.test(url.hostname)) return;
  // Versijas pārbaude — vienmēr no tīkla
  if (url.pathname.endsWith('version.json')) return;
  // Lapa: vispirms tīkls (lai saņemtu jauno versiju), bezsaistē — kešs
  if (req.mode === 'navigate' || /(index|privacy|word)\.html$|config\.js$/.test(url.pathname)) {
    // katrai lapai sava kešatmiņas atslēga (Word panelis nedrīkst saņemt index.html un otrādi)
    const f = (url.pathname.match(/[^/]+\.(?:html|js)$/) || ['index.html'])[0], key = './' + f;
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return r; })
      .catch(() => caches.match(key).then(h => h || fetch(req))));
    return;
  }
  // Pārējais (ikonas, PDF/DOCX bibliotēkas no cdnjs): kešs, tad tīkls
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok && (url.origin === location.origin || url.hostname === 'cdnjs.cloudflare.com')) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
    return r;
  })));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => 'focus' in x); return c ? c.focus() : self.clients.openWindow('./#fokuss'); })); });
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
