// Uso sem internet: tenta a rede por 4 segundos e, se falhar, usa a última cópia guardada.
const NOME = 'noticias-v5';
const BASE = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'icones/icone-192.png', 'dados/edicoes.json'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(NOME);
  await c.addAll(BASE);
  const l = await (await c.match('dados/edicoes.json')).json();
  await c.addAll(l.slice(0, 7).map(x => `dados/${x.data}.json`));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('noticias-') && n !== NOME) await caches.delete(n);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const rede = (async () => {
    const r = await fetch(e.request, { cache: 'no-cache' });
    if (r.ok) await (await caches.open(NOME)).put(e.request, r.clone());
    return r;
  })();
  e.waitUntil(rede.catch(() => {}));
  e.respondWith((async () => {
    const limite = new Promise((_, nao) => setTimeout(() => nao(new Error('demorou')), 4000));
    try { return await Promise.race([rede, limite]); }
    catch { return await caches.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' && await caches.match('./')) || rede; }
  })());
});
