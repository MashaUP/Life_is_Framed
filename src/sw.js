// Service worker: tiene l'app sul dispositivo e la fa partire senza rete. Scritto a mano, senza librerie; l'elenco dei file lo riempie la build.
const CACHE = '__CACHE__', FILE = [/*__FILE__*/], CONDIVISI = 'lif-condivisi', AI = 'lif-ai-1';

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('lif-') && k !== CACHE && k !== CONDIVISI && k !== AI) await caches.delete(k); await self.clients.claim(); })()); });
// La versione nuova parte solo quando la persona lo chiede: mai un ricaricamento a metà di un lavoro.
self.addEventListener('message', (e) => { if (e.data === 'attiva') void self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.method === 'POST' && u.pathname.endsWith('/condividi')) { e.respondWith(ricevi(r)); return; }
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') { e.respondWith(caches.match('./', { ignoreSearch: true }).then((x) => x ?? fetch(r))); return; }
  if (u.pathname.includes('/ai/') || u.pathname.endsWith('.wasm')) { e.respondWith(alPrimoUso(r)); return; }
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((x) => x ?? fetch(r)));
});

/** Modello e motore dell'AI: si scaricano quando servono, poi restano. Se non c'è spazio per tenerli si usano lo stesso, e la prossima volta si riscaricano. */
async function alPrimoUso(r) { const c = await caches.open(AI), x = await c.match(r); if (x) return x; const n = await fetch(r); if (n.ok) await c.put(r, n.clone()).catch(() => {}); return n; }

/** Foto mandate all'app dal menu «Condividi» del telefono: si parcheggiano qui finché l'app non le importa. */
async function ricevi(r) {
  try {
    const f = (await r.formData()).getAll('foto'), c = await caches.open(CONDIVISI);
    for (const k of await c.keys()) await c.delete(k);
    await Promise.all(f.filter((x) => x instanceof File && x.size).slice(0, 30).map((x, i) => c.put(new Request(`./condiviso/${i}?nome=${encodeURIComponent(x.name)}`), new Response(x, { headers: { 'content-type': x.type } }))));
  } catch { /* senza foto si apre comunque l'app */ }
  return Response.redirect('./#/condivise', 303);
}
