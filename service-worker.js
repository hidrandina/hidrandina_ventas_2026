/* HIDRANDINA_VENTAS — shell PWA para inspección OM5 en campo.
 * Solo almacena recursos estáticos del mismo origen. Nunca intercepta POST/API ni datos personales.
 */
const CACHE_NAME = 'hidrandina-shell-campo-om5-v25';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './campo-om5.js?v=REV221', './campo-om5.css?v=REV222',
  './emision-cartas-om5.js?v=REV004',
  './revision-om5.js?v=REV222', './revision-om5.css?v=REV222', './mejoras-ui-hidrandina.js?v=REV222', './mejoras-ui-hidrandina.css?v=REV222', './informes-inspeccion-om5.js?v=REV241', './fichas-inspeccion-om5.js?v=REV241', './observaciones-om5.js',
  './firmas-personal.js', './notificaciones-ui.js',
  './mensajes-ui.js', './memorandos-masivos.js', './permisos-menu.js', './roles-permisos.js',
  './presentacion-institucional.js', './presentacion-institucional.css', './personal-institucional.css',
  './icons/icon-192.png', './icons/icon-512.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL.map(url => new Request(url, {cache: "reload"})))).catch(() => Promise.resolve()));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('hidrandina-shell-') && k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const BANDEJA_PATH = new URL('./bandeja-trabajo.js', self.location.href).pathname;
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req, {cache: "no-store"}).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy)); } return response;
    }).catch(() => new Response('Sin conexión. Vuelva a conectar para cargar la versión vigente de Hidrandina.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}})));
    return;
  }
  // Mi bandeja de trabajo. Omitir únicamente la copia antigua de este recurso.
  if (url.pathname === BANDEJA_PATH) {
    // Una página que conserve la referencia anterior también recibe la nueva bandeja.
    const version = url.searchParams.get('v');
    if (!version || version === 'REV217') url.searchParams.set('v', 'REV256-3846512beed496');
    event.respondWith(fetch(url.href, {cache: 'no-store'}));
    return;
  }
  if (url.pathname.endsWith('/inspecciones-om5.js')) {
    event.respondWith(fetch(req, {cache: 'no-store'}));
    return;
  }
  if (url.pathname.endsWith('/observaciones-om5.js')) {
    event.respondWith(fetch(req, {cache: 'no-store'}));
    return;
  }
  if (url.pathname.endsWith('/ampliaciones-ui.js')) {
    event.respondWith(fetch(req, {cache: 'no-store'}));
    return;
  }
  if (url.pathname.endsWith('/emision-cartas-om5.js')) {
    event.respondWith(fetch(req, {cache: 'no-store'}));
    return;
  }
  event.respondWith(caches.match(req).then(cached => cached || fetch(req).then(response => {
    if (response && response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(req, copy)); }
    return response;
  })));
});
