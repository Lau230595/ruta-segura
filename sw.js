/* Ruta Segura · Service worker
   Permite jugar SIN INTERNET en la feria (el wifi suele fallar) y abrir el juego
   como aplicación instalada. Estrategia: el juego se guarda al primer ingreso;
   luego se sirve desde caché y se actualiza en segundo plano. */
const VERSION = 'ruta-segura-v3';
const CORE = [
  './', './index.html', './css/estilos.css',
  './js/accesibilidad.js', './js/juego.js', './js/examen.js', './js/evaluacion.js', './js/pwa.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return;
  if (same && /\.(pdf|docx|zip)$/i.test(url.pathname)) return;          // documentos pesados: siempre de la red
  e.respondWith(caches.open(VERSION).then(async cache => {
    const hit = await cache.match(req, { ignoreSearch: same });
    const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    return res || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }));
});
