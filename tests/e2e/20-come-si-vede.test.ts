// Ciò che si salva è ciò che si vede: ogni formato si confronta con l'anteprima, pixel per pixel. Vale anche per gli esempi dell'app, che non passano dall'importazione.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright-core';
import { leggiZip } from '../../src/dati/zip.ts';
import { avvia, finche, FOTO, importa, pulita, scarica, scheda, vai, type Prova } from './aiuti.ts';

let v: Prova; before(async () => { v = await avvia(); }); after(async () => { await v.chiudi(); });
const w = (p: Page): ReturnType<Page['locator']> => p.locator('dialog[data-nome=esporta]'), PREDA = 'Anteprima di ciò che verrà esportato';
/** I sei esempi dell'Editor. */
const ESEMPI = ['Un incontro', 'Una stanza da esplorare', 'Tre scene di una storia', 'Due finali', 'Una tavola a fumetti', 'Una pagina di diario'];

async function apri(p: Page, nome: string): Promise<void> {
  await vai(p, '/'); await vai(p, '/editor'); await p.locator('.modelli').first().waitFor(); await p.getByRole('button', { name: new RegExp(`^${nome}`) }).first().click(); await p.waitForSelector('.tela-pagina');
  await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor();
}
/** Quanto differisce un'immagine dall'anteprima della finestra: media dei tre colori, da 0 a 255. E quanti colori diversi ha: un file senza foto ne ha pochissimi. */
async function confronta(p: Page, byte: Uint8Array, mime: string, istante = 0): Promise<{ diff: number; colori: number; w: number; h: number }> {
  return p.evaluate(async ({ b64, mime, istante, preda }) => {
    const blob = await (await fetch(`data:${mime};base64,${b64}`)).blob(), t = document.querySelector<HTMLCanvasElement>(`[aria-label="${preda}"]`)!, W = t.width, H = t.height;
    let img: CanvasImageSource, w: number, h: number;
    if (mime.startsWith('video/')) { const f = document.createElement('video'); f.muted = true; f.src = URL.createObjectURL(blob); await new Promise((si, no) => { f.onloadeddata = si; f.onerror = no; }); if (istante) await new Promise((si) => { f.onseeked = si; f.currentTime = istante; }); img = f; w = f.videoWidth; h = f.videoHeight; } else { const i = await createImageBitmap(blob); img = i; w = i.width; h = i.height; }
    const c = new OffscreenCanvas(W, H), g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, H);
    const a = g.getImageData(0, 0, W, H).data, q = t.getContext('2d')!.getImageData(0, 0, W, H).data, s = new Set<number>(); let d = 0;
    for (let i = 0; i < a.length; i += 4) { d += Math.abs(a[i]! - q[i]!) + Math.abs(a[i + 1]! - q[i + 1]!) + Math.abs(a[i + 2]! - q[i + 2]!); s.add(((a[i]! >> 3) << 10) | ((a[i + 1]! >> 3) << 5) | (a[i + 2]! >> 3)); }
    return { diff: d / (a.length / 4) / 3, colori: s.size, w, h };
  }, { b64: Buffer.from(byte).toString('base64'), mime, istante, preda: PREDA });
}
const salva = (p: Page): Promise<{ nome: string; percorso: string }> => scarica(p, () => w(p).locator('footer').getByRole('button', { name: /^Esporta/ }).click());
/** Il primo JPEG dentro un PDF: ogni pagina è un'immagine sola. */
function jpegDi(b: Buffer): Buffer { const i = b.indexOf(Buffer.from([0xff, 0xd8, 0xff])); assert.ok(i > 0, 'nel PDF non c’è nessuna immagine'); return b.subarray(i, b.indexOf('endstream', i)); }

for (const nome of ESEMPI) test(`«${nome}» si salva come si vede: foto, contorni e tutto il resto`, async () => {
  const s = await scheda(v), { p } = s; await apri(p, nome); await w(p).getByRole('button', { name: /^PNG/ }).click(); await p.waitForTimeout(900);
  const f = await salva(p), r = await confronta(p, readFileSync(f.percorso), 'image/png');
  assert.ok(r.diff < 5, `«${nome}»: il file non è come l’anteprima (differenza media ${r.diff.toFixed(1)} su 255, ${r.colori} colori)`); assert.ok(r.colori > 400, `«${nome}»: solo ${r.colori} colori`);
  assert.doesNotMatch(await w(p).locator('.esito').innerText(), /manca/); pulita(s); await s.c.close();
});

test('JPEG, PDF, GIF, video e fotogrammi hanno la stessa foto dell’anteprima', async () => {
  const s = await scheda(v), { p } = s; await apri(p, 'Un incontro'); await p.waitForTimeout(600); const bott = (n: string): Promise<void> => w(p).getByRole('button', { name: n, exact: true }).click();
  await w(p).getByRole('button', { name: /^JPEG/ }).click(); await p.waitForTimeout(500); let f = await salva(p), r = await confronta(p, readFileSync(f.percorso), 'image/jpeg'); assert.ok(r.diff < 5, `JPEG: ${r.diff.toFixed(1)}`);
  await bott('PDF'); f = await salva(p); r = await confronta(p, jpegDi(readFileSync(f.percorso)), 'image/jpeg'); assert.ok(r.diff < 6, `PDF: ${r.diff.toFixed(1)}`);
  // Nei filmati i testi e i contorni possono muoversi un poco: conta che la foto ci sia
  await bott('GIF'); await w(p).getByRole('slider', { name: 'Durata' }).fill('1'); f = await salva(p); await bott('Immagine'); r = await confronta(p, readFileSync(f.percorso), 'image/gif'); assert.ok(r.diff < 16 && r.colori > 100, `GIF: ${r.diff.toFixed(1)}, ${r.colori} colori`);
  await bott('Fotogrammi'); await w(p).getByRole('slider', { name: 'Durata' }).fill('1'); await w(p).getByLabel('Fotogrammi al secondo').selectOption('1'); f = await salva(p); const z = await leggiZip(new Uint8Array(readFileSync(f.percorso))), uno = [...z.values()][0]!; await bott('Immagine'); r = await confronta(p, uno, 'image/jpeg'); assert.ok(r.diff < 8, `Fotogrammi: ${r.diff.toFixed(1)}`);
  if (await w(p).getByRole('button', { name: 'Video', exact: true }).count()) { await bott('Video'); await w(p).getByRole('slider', { name: 'Durata' }).fill('1'); await p.waitForTimeout(600); f = await salva(p); await bott('Immagine'); r = await confronta(p, readFileSync(f.percorso), f.nome.endsWith('mp4') ? 'video/mp4' : 'video/webm', 0.4); assert.ok(r.diff < 12 && r.colori > 300, `Video: ${r.diff.toFixed(1)}, ${r.colori} colori`); }
  pulita(s); await s.c.close();
});

test('storyboard e vignette hanno le loro foto', async () => {
  // Gli esempi si offrono a chi non ha ancora progetti: ogni prova parte da un archivio vuoto
  const una = async (esempio: string, che: string, torna: string): Promise<{ f: { percorso: string }; colori: (b: Uint8Array, mime: string) => Promise<number>; fine: () => Promise<void> }> => { const s = await scheda(v), { p } = s; await apri(p, esempio); await p.waitForTimeout(600); await w(p).getByRole('button', { name: che, exact: true }).click(); const f = await salva(p); await w(p).getByRole('button', { name: torna, exact: true }).click(); await p.waitForTimeout(300); return { f, colori: async (b, mime) => (await confronta(p, b, mime)).colori, fine: async () => { pulita(s); await s.c.close(); } }; };
  const a = await una('Tre scene di una storia', 'Storyboard', 'Questa pagina'); assert.ok(await a.colori(readFileSync(a.f.percorso), 'image/png') > 1200, 'storyboard senza foto'); await a.fine();
  const b = await una('Una tavola a fumetti', 'Vignette', 'Immagine'), z = await leggiZip(new Uint8Array(readFileSync(b.f.percorso))); assert.equal(z.size, 4);
  for (const [n, x] of z) assert.ok(await b.colori(x, n.endsWith('png') ? 'image/png' : 'image/jpeg') > 300, `${n} senza foto`); await b.fine();
});

test('«Prima e dopo» parte dalla foto vera anche con un esempio', async () => {
  const s = await scheda(v), { p } = s; await apri(p, 'Un incontro'); await p.keyboard.press('Escape'); await w(p).waitFor({ state: 'detached' });
  await p.getByRole('button', { name: /^Altro|^Menu/ }).first().click(); await p.getByRole('menuitem', { name: /Prima e dopo/ }).click(); await finche(() => p.locator('.titolo-progetto, header h1, header input').first().inputValue().catch(() => p.title()), (x) => /prima e dopo/i.test(x), 'il confronto', 20_000);
  await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).getByRole('button', { name: /^PNG/ }).click(); await p.waitForTimeout(900); const r = await confronta(p, readFileSync((await salva(p)).percorso), 'image/png'); assert.ok(r.diff < 5 && r.colori > 600, `${r.diff.toFixed(1)}, ${r.colori} colori`);
  pulita(s); await s.c.close();
});

test('se una foto non c’è più, prima di salvare lo dice e chiede', async () => {
  const s = await scheda(v), { p } = s; await importa(p, FOTO('gatto')); await p.getByText('Salvato', { exact: true }).first().waitFor();
  await p.evaluate(() => new Promise<void>((si, no) => { const r = indexedDB.open('life-is-framed'); r.onerror = () => no(r.error); r.onsuccess = () => { const q = r.result.transaction('risorse', 'readwrite'), o = q.objectStore('risorse'); o.getAllKeys().onsuccess = (e) => { for (const k of (e.target as IDBRequest<string[]>).result) if (k.startsWith('foto-')) o.delete(k); }; q.oncomplete = () => { r.result.close(); si(); }; }; }));
  await p.getByRole('button', { name: 'Esporta', exact: true }).first().click(); await w(p).waitFor(); await w(p).locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click();
  const c = p.getByRole('dialog', { name: 'Nel file manca qualcosa' }); await c.waitFor(); await c.getByRole('button', { name: 'Non salvare' }).click(); await c.waitFor({ state: 'detached' }); assert.equal(await w(p).locator('.esito').count(), 0, 'ha salvato lo stesso');
  await w(p).locator('footer').getByRole('button', { name: 'Esporta', exact: true }).click(); await c.waitFor(); const f = await scarica(p, () => c.getByRole('button', { name: 'Salva lo stesso' }).click()); assert.match(f.nome, /\.(jpg|png)$/); await w(p).getByText(/manca almeno una foto/).waitFor();
  await s.c.close();
});
