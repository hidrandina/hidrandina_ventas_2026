/* HIDRANDINA_VENTAS — shell PWA para inspección OM5 en campo.
 * Solo almacena recursos estáticos del mismo origen. Nunca intercepta POST/API ni datos personales.
 */
const CACHE_NAME = 'hidrandina-shell-campo-om5-v5';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './inspecciones-om5.js?v=REV218', './campo-om5.js?v=1', './campo-om5.css?v=1',
  './ampliaciones-ui.js', './informes-inspeccion-om5.js', './observaciones-om5.js',
  './bandeja-trabajo.js', './firmas-personal.js', './notificaciones-ui.js',
  './mensajes-ui.js', './memorandos-masivos.js', './permisos-menu.js', './roles-permisos.js',
  './presentacion-institucional.js', './presentacion-institucional.css', './personal-institucional.css',
  './icons/icon-192.png', './icons/icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).catch(() => Promise.resolve()));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hidrandina-shell-') && k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(response => {
      const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)); return response;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  event.respondWith(fetch(req).then(response => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(req, copy)).catch(()=>{}); }
    return response;
  }).catch(async()=> (await caches.match(req)) || Response.error()));
});
