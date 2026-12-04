// Service worker do simulador: cache do jogo inteiro para funcionar offline.
const VERSAO = 'onshore-ops-v1';
const ARQUIVOS = [
  './', './index.html', './css/game.css', './manifest.webmanifest',
  './js/main.js', './js/vendor/three.module.min.js',
  './js/world/world.js', './js/world/models.js', './js/world/player.js',
  './js/core/sim.js', './js/core/engine.js', './js/core/progression.js',
  './js/data/missions.js', './js/data/tools.js', './js/data/fields.js', './js/data/failures.js', './js/data/equipment.js',
  './js/ui/dom.js', './js/ui/views.js', './js/ui/missionView.js', './js/ui/charts.js',
  '../icons/icon-192.png', '../icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('onshore-ops') && k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const rede = fetch(req).then((resp) => {
      if (resp.ok) caches.open(VERSAO).then((c) => c.put(req, resp.clone()));
      return resp;
    }).catch(() => hit);
    return hit || rede;
  }));
});
