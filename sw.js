/* Service worker: guarda l'app perquè s'obri ràpid i es pugui instal·lar. Les dades (Graph) no es guarden mai. */
var VERSIO = 'tasques-v2';
var FITXERS = ['./', 'index.html', 'estil.css', 'app.js', 'logic.js', 'magatzem.js', 'onedrive.js', 'demo.js', 'config.js',
  'vendor/msal-browser.min.js', 'manifest.webmanifest', 'icona.svg', 'icona-192.png', 'icona-512.png'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(VERSIO).then(function (c) { return c.addAll(FITXERS); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSIO; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
// Primer la xarxa (sempre la versió nova de l'app); la memòria cau només si no hi ha connexió.
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copia = r.clone(); caches.open(VERSIO).then(function (c) { c.put(e.request, copia); }); return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
