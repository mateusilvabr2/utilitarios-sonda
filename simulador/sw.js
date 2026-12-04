// Service worker do simulador: guarda o jogo inteiro no aparelho para jogar sem internet.
// Ao alterar qualquer arquivo do jogo, suba a VERSAO para os aparelhos baixarem a atualização.
const VERSAO = 'onshore-ops-v2';
const ARQUIVOS = [
  './', './index.html', './css/game.css', './manifest.webmanifest',
  './fonts/inter.woff2', './fonts/jetbrains-mono.woff2',
  './icons/icon-192.png', './icons/icon-512.png',
  './js/main.js', './js/vendor/three.module.min.js',
  './js/world/world.js', './js/world/models.js', './js/world/player.js',
  './js/core/sim.js', './js/core/engine.js', './js/core/progression.js',
  './js/data/missions.js', './js/data/tools.js', './js/data/fields.js', './js/data/failures.js', './js/data/equipment.js',
  './js/ui/dom.js', './js/ui/views.js', './js/ui/missionView.js', './js/ui/charts.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('onshore-ops') && k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Cache primeiro (abre instantâneo e offline); atualiza em segundo plano quando há rede.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const hit = await cache.match(req, { ignoreSearch: true })
      || (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
    const rede = fetch(req).then((resp) => {
      if (resp.ok && resp.type === 'basic') cache.put(req, resp.clone());
      return resp;
    }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(rede.catch(() => {})); return hit; }
    return rede;
  })());
});
