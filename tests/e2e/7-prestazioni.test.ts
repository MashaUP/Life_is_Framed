// Prestazioni misurate, non promesse: foto enormi, scene affollate, collezioni grandi, sessioni lunghe. I tempi si stampano; i limiti sono larghi per reggere anche macchine lente.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { avvia, finche, pulita, scarica, scegliFile, scheda, stato, sulla, trova, vai, type Prova, type Scheda } from './aiuti.ts';

let v: Prova, s: Scheda;
const P = (): Scheda['p'] => s.p, bott = (n: string | RegExp): ReturnType<Scheda['p']['getByRole']> => P().getByRole('button', { name: n, exact: typeof n === 'string' }), dice = (che: string, n: number, u = 'ms'): void => console.log(`    ${che}: ${Math.round(n)} ${u}`);
const memoria = async (): Promise<number> => { const c = await s.c.newCDPSession(P()); await c.send('HeapProfiler.collectGarbage'); const m = await c.send('Performance.enable').then(() => c.send('Performance.getMetrics')) as { metrics: { name: string; value: number }[] }; await c.detach(); return m.metrics.find((x) => x.name === 'JSHeapUsedSize')!.value / 1e6; };
/** Media di ridisegni completi della pagina. */
const ridisegno = (): Promise<number> => P().evaluate(async () => { const { t } = (window as unknown as { __lif: { t: { aggiorna: () => void } } }).__lif, x: number[] = []; for (let i = 0; i < 20; i++) x.push(await new Promise<number>((si) => { let a = 0; requestAnimationFrame(() => { a = performance.now(); }); t.aggiorna(); requestAnimationFrame(() => si(performance.now() - a)); })); return x.sort((a, b) => a - b)[10]!; });

describe('prestazioni', { concurrency: false }, () => {
  before(async () => { v = await avvia(); s = await scheda(v); });
  after(async () => { await s.c.close(); await v.chiudi(); });

  it('foto da 24 megapixel: importazione, selezione, disegno, esportazione piena', async () => {
    const b64 = await P().evaluate(async () => { const c = document.createElement('canvas'); c.width = 6000; c.height = 4000; const g = c.getContext('2d')!, a = g.createLinearGradient(0, 0, 6000, 4000); a.addColorStop(0, '#23406b'); a.addColorStop(1, '#d99a6c'); g.fillStyle = a; g.fillRect(0, 0, 6000, 4000); for (let i = 0; i < 5000; i++) { g.fillStyle = `hsla(${i % 60 + 190}, 40%, ${30 + (i % 40)}%, .5)`; g.fillRect((i * 977) % 6000, (i * 577) % 4000, 60, 40); } g.fillStyle = '#c23a2e'; g.beginPath(); g.ellipse(3000, 2000, 900, 1200, 0, 0, 7); g.fill(); return c.toDataURL('image/jpeg', 0.92).split(',')[1]!; }), buffer = Buffer.from(b64, 'base64');
    let t = Date.now(); await scegliFile(P(), P().getByRole('button', { name: 'Importa una foto', exact: true }).first(), { name: 'grande.jpg', mimeType: 'image/jpeg', buffer }); await P().waitForSelector('.tela-pagina', { timeout: 60_000 }); dice(`importazione di ${(buffer.length / 1e6).toFixed(1)} MB`, Date.now() - t); assert.ok(Date.now() - t < 20_000);
    t = Date.now(); await sulla(P(), [0.3, 0.15], [0.7, 0.85]); await finche(() => stato(P()), (x) => trova(x, 'soggetto').some((e) => e.maschera), 'selezione', 40_000); dice('selezione guidata', Date.now() - t); const r = await ridisegno(); dice('ridisegno', r); assert.ok(r < 60);
    await bott('Esporta').click(); await P().waitForTimeout(1500); t = Date.now(); const d = await scarica(P(), () => P().locator('dialog[open] footer').getByRole('button', { name: 'Esporta' }).click()), f = readFileSync(d.percorso); dice(`esportazione ${f.readUInt32BE(16)}×${f.readUInt32BE(20)}`, Date.now() - t); assert.ok(f.readUInt32BE(16) >= 5990, 'piena risoluzione'); assert.ok(Date.now() - t < 60_000); await P().keyboard.press('Escape'); dice('memoria JavaScript', await memoria(), 'MB');
  });

  it('scena con ottanta elementi: resta fluida', async () => {
    await P().locator('.cassettiera').getByRole('button', { name: 'Adesivi', exact: true }).click(); const b = P().locator('.cassetto .pezzo > button:first-child'); await b.first().waitFor(); const n = await b.count(); for (let i = 0; i < 80; i++) await b.nth(i % n).evaluate((x: HTMLElement) => x.click()); const x = await finche(() => stato(P()), (q) => q.elementi.length >= 82, 'ottanta elementi in più', 20_000); const r = await ridisegno(); dice(`ridisegno con ${x.elementi.length} elementi`, r); assert.ok(r < 120); const t = Date.now(); await finche(() => stato(P()), (q) => q.salvataggio === 'salvato', 'salvataggio', 20_000); dice('salvataggio', Date.now() - t);
  });

  it('sessione lunga: trecento modifiche e poi tutte annullate, la memoria non scappa', async () => {
    const m0 = await memoria(), t = Date.now(); await P().keyboard.press('v'); for (let i = 0; i < 300; i++) await P().keyboard.press(i % 2 ? 'ArrowRight' : 'Shift+ArrowDown'); dice('trecento spostamenti', Date.now() - t); for (let i = 0; i < 160; i++) await P().keyboard.press('Control+z'); await P().waitForTimeout(500); const m1 = await memoria(); dice('memoria prima', m0, 'MB'); dice('memoria dopo', m1, 'MB'); assert.ok(m1 - m0 < 60, `cresciuta di ${Math.round(m1 - m0)} MB`);
  });

  it('collezione di mille giochi e archivio di trecento progetti: elenchi pronti in fretta', async () => {
    await vai(P(), '/collezione'); await P().locator('.tessera-gioco').first().waitFor(); await P().evaluate(() => new Promise<void>((si) => { const r = indexedDB.open('life-is-framed'); r.onsuccess = () => { const t = r.result.transaction(['giochi', 'progetti'], 'readwrite'), g = t.objectStore('giochi'), p = t.objectStore('progetti'), q = g.get('gioco-lis1'), k = p.getAll(); q.onsuccess = () => { for (let i = 0; i < 1000; i++) g.put({ ...q.result, id: `gioco-m${i}`, titolo: `Gioco numero ${i}`, predefinito: null }); }; k.onsuccess = () => { const u = k.result[0]; for (let i = 0; i < 300; i++) p.put({ ...u, id: `prog-${i}`, titolo: `Progetto ${i}` }); }; t.oncomplete = () => si(); }; })); await P().reload();
    let t = Date.now(); await finche(() => P().locator('.tessera-gioco').count(), (n) => n === 1010, 'mille giochi', 30_000); dice('1010 giochi in griglia', Date.now() - t); t = Date.now(); await P().getByLabel('Cerca un gioco').fill('numero 77'); await finche(() => P().locator('.tessera-gioco').count(), (n) => n === 11, 'ricerca'); dice('ricerca', Date.now() - t); t = Date.now(); await vai(P(), '/editor'); await finche(() => P().locator('.stampa').count(), (n) => n >= 300, 'trecento progetti', 30_000); dice('301 progetti in elenco', Date.now() - t); assert.ok(Date.now() - t < 10_000);
  });
  it('nessun errore nella console', () => pulita(s));
});
