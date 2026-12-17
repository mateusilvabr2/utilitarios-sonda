// Service worker: guarda o app inteiro no primeiro acesso e serve do cache depois (funciona offline).
const VERSAO = 'utilitarios-sonda-v3';
const ARQUIVOS = [
  './', './index.html', './css/style.css', './js/app.js', './js/calc.js',
  './js/modulos.js', './js/format.js', './js/data.js', './js/termos.js', './manifest.webmanifest',
  './icons/icon-192.png', './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((chaves) => Promise.all(chaves.filter((k) => k !== VERSAO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const rede = fetch(req).then((resp) => {
        if (resp.ok) caches.open(VERSAO).then((c) => c.put(req, resp.clone()));
        return resp;
      }).catch(() => hit || caches.match('./index.html'));
      return hit || rede;
    })
  );
});
