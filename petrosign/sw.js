// Service worker do PetroSign: guarda o app inteiro (inclui leitor/gerador de PDF) e serve do cache.
// Também recebe arquivos enviados pelo "Compartilhar" do celular (share_target).
const VERSAO = 'petrosign-v3';
const RECEBIDO = 'petrosign-recebido';
const ARQUIVOS = [
  './', './index.html', './css/sign.css', './manifest.webmanifest',
  './js/app.js', './js/signature.js', './js/carimbo.js', './js/geom.js', './js/util.js',
  './vendor/pdf.min.mjs', './vendor/pdf.worker.min.mjs', './vendor/pdf-lib.esm.min.js',
  './icons/icon-192.png', './icons/icon-512.png',
];
const ESCOPO = self.registration.scope;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSAO && k !== RECEBIDO).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function receberCompartilhado(req) {
  try {
    const fd = await req.formData();
    const f = fd.get('documento');
    if (f && f.size) {
      const c = await caches.open(RECEBIDO);
      await c.put(new URL('__recebido', ESCOPO).href, new Response(f, {
        headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(f.name || 'documento') },
      }));
    }
  } catch (_) { /* segue para o app mesmo assim */ }
  return Response.redirect(new URL('./?recebido=1', ESCOPO).href, 303);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method === 'POST' && url.origin === self.location.origin && url.href.startsWith(ESCOPO)) {
    e.respondWith(receberCompartilhado(req));
    return;
  }
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const rede = fetch(req).then((resp) => {
        if (resp.ok) { const copia = resp.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
        return resp;
      }).catch(() => hit || caches.match('./index.html'));
      return hit || rede;
    })
  );
});
