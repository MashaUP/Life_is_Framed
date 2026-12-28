// Il motore della «Foto dipinta»: ripetibile, uguale a ogni misura, con i volti trattati con più cura.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pensa, stendi, type Raster } from '../../src/immagini/dipinta.ts';
import { leggiClassificatore, trovaVolti } from '../../src/immagini/volti.ts';
import { voltiIn } from '../../src/immagini/dipinta.worker.ts';
import { conPreset, PRESET } from '../../src/modelli/preset.ts';
import { regolazioniBase, senzaRegolazioni } from '../../src/nucleo/valori.ts';

/** Una scena finta: cielo che sfuma, prato pieno di fili, un muro liscio con sopra un cerchio e un occhio piccolo e scuro. */
function scena(w = 480, h = 320): Raster {
  const dati = new Uint8ClampedArray(w * h * 4); let s = 7; const r = (): number => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; let c: [number, number, number] = y < h * 0.45 ? [120 + y * 0.4, 160 + y * 0.3, 220] : x < w * 0.5 ? [50 + r() * 70, 110 + r() * 80, 40 + r() * 30] : [190, 170, 150];
    if (Math.hypot(x - w * 0.75, y - h * 0.7) < 46) c = [200, 60, 50]; if (Math.hypot(x - w * 0.75, y - h * 0.7) < 5) c = [15, 12, 20];
    dati[o] = c[0]; dati[o + 1] = c[1]; dati[o + 2] = c[2]; dati[o + 3] = 255;
  }
  return { w, h, dati };
}
const tutto = (p: { w: number; h: number }): { x: number; y: number; w: number; h: number } => ({ x: 0, y: 0, w: p.w, h: p.h });
const diff = (a: ArrayLike<number>, b: ArrayLike<number>): number => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i]! - b[i]!); return s / a.length; };
/** Quanto cambia un punto rispetto a quello accanto, in un riquadro. */
const grana = (d: Uint8ClampedArray, w: number, x0: number, y0: number, x1: number, y1: number): number => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * w + x) * 4; s += Math.abs(d[i]! - d[i + 4]!) + Math.abs(d[i + 1]! - d[i + 5]!); n++; } return s / n; };

test('dipinge sempre allo stesso modo, tiene i colori e toglie la grana fine', () => {
  const p = scena(), a = pensa(p, { dettagli: 50, pennello: 50 }), b = pensa(scena(), { dettagli: 50, pennello: 50 }); assert.deepEqual(a.di, b.di); assert.deepEqual(a.colpi, b.colpi);
  const f = stendi(a, p.w, tutto(p), 0); assert.equal(f.length, p.dati.length); assert.ok(grana(f, p.w, 20, 170, 220, 300) < grana(p.dati, p.w, 20, 170, 220, 300) * 0.35, 'il prato è rimasto pieno di fili');
  const media = (d: Uint8ClampedArray): number[] => [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < d.length; i += 4) s += d[i]!; return s / (d.length / 4); }); media(f).forEach((v, c) => assert.ok(Math.abs(v - media(p.dati)[c]!) < 14, `il colore ${c} si è spostato troppo`));
  assert.ok(f.every((v, i) => i % 4 !== 3 || v === 255), 'il quadro ha punti trasparenti');
});

test('a ogni misura è lo stesso quadro, e un pezzo è uguale al suo posto nell’intero', () => {
  const p = scena(), q = pensa(p, { dettagli: 50, pennello: 60 }), W = 1200, H = 800, grande = stendi(q, W, { x: 0, y: 0, w: W, h: H }, 60), parte = { x: 610, y: 333, w: 240, h: 170 }, pezzo = stendi(q, W, parte, 60), atteso = new Uint8ClampedArray(pezzo.length);
  for (let y = 0; y < parte.h; y++) atteso.set(grande.subarray(((parte.y + y) * W + parte.x) * 4, ((parte.y + y) * W + parte.x + parte.w) * 4), y * parte.w * 4); assert.ok(diff(pezzo, atteso) < 0.6, `il pezzo differisce di ${diff(pezzo, atteso).toFixed(2)}`);
  // Ingrandito e rimpicciolito resta quello: si confrontano le medie a riquadri
  const piccolo = stendi(q, p.w, tutto(p), 60), blocchi = (d: Uint8ClampedArray, w: number, h: number): number[] => { const o: number[] = []; for (let by = 0; by < 16; by++) for (let bx = 0; bx < 24; bx++) { let s = 0, n = 0; for (let y = Math.floor((by * h) / 16); y < ((by + 1) * h) / 16; y++) for (let x = Math.floor((bx * w) / 24); x < ((bx + 1) * w) / 24; x++) { s += d[(y * w + x) * 4 + 1]!; n++; } o.push(s / n); } return o; }; assert.ok(diff(blocchi(piccolo, p.w, p.h), blocchi(grande, W, H)) < 2.5);
});

test('più dettagli, più piani; sotto un volto e fuori dal soggetto cambia la cura', () => {
  const p = scena(), n = (d: number): number => { const q = pensa(p, { dettagli: d, pennello: 50 }); return q.tinte.length / 3; }; assert.ok(n(90) > n(50) && n(50) > n(10), `${n(10)} ${n(50)} ${n(90)}`);
  const x = Math.round(p.w * 0.25), y = Math.round(p.h * 0.72), senza = stendi(pensa(p, { dettagli: 30, pennello: 50 }), p.w, tutto(p), 0), con = stendi(pensa(p, { dettagli: 30, pennello: 50 }, { volti: [{ x, y, lato: 90, forza: 50 }] }), p.w, tutto(p), 0); assert.ok(grana(con, p.w, x - 30, y - 20, x + 30, y + 5) > grana(senza, p.w, x - 30, y - 20, x + 30, y + 5) * 1.5, 'dove c’è un volto non bada di più');
  const sogg = new Uint8Array(p.w * p.h).map((_, i) => (i % p.w > p.w / 2 ? 255 : 0)), calmo = pensa(p, { dettagli: 80, pennello: 50, sfondo: 100 }, { soggetto: sogg }), pieno = pensa(p, { dettagli: 80, pennello: 50, sfondo: 0 }, { soggetto: sogg }); assert.ok(calmo.tinte.length < pieno.tinte.length, 'lo sfondo non si è semplificato');
});

test('regge foto minuscole, tutte uguali o larghissime', () => { for (const [w, h] of [[8, 8], [3, 40], [900, 12]] as const) { const p = { w, h, dati: new Uint8ClampedArray(w * h * 4).fill(130) }, q = pensa(p, { dettagli: 50, pennello: 100 }), f = stendi(q, w * 2, { x: 0, y: 0, w: w * 2, h: h * 2 }, 60); assert.equal(f.length, w * h * 16); assert.ok(f.every((v) => Number.isFinite(v))); } });

test('il classificatore dei volti si legge, rifiuta un file rovinato e non vede volti dove non ce ne sono', () => {
  const b = readFileSync(join(resolve(import.meta.dirname, '../..'), 'public/volti.bin')), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, k = leggiClassificatore(buf); assert.deepEqual([k.profondita, k.alberi], [6, 468]);
  assert.throws(() => leggiClassificatore(buf.slice(0, 5000)), /non valido/); assert.deepEqual(voltiIn(scena(), k), []); assert.deepEqual(trovaVolti(new Uint8Array(200 * 200), 200, 200, k), []);
});

test('le atmosfere non spengono la Foto dipinta, se non ne parlano; «Originale» sì', () => {
  const r = regolazioniBase({ quadro: 100, quadroDettagli: 80 }), con = (id: string, forza = 100): ReturnType<typeof conPreset> => conPreset(r, PRESET.find((x) => x.id === id)!.valori, forza); assert.equal(con('dorata').quadro, 100); assert.equal(con('dorata', 50).quadroDettagli, 80); assert.equal(con('originale').quadro, 0); assert.equal(conPreset(regolazioniBase(), PRESET.find((x) => x.id === 'dipinto')!.valori).quadro, 100);
  assert.ok(senzaRegolazioni(regolazioniBase({ quadroDettagli: 10, quadroTinta: 0 })), 'come dipingere non conta, se non si dipinge'); assert.ok(!senzaRegolazioni(regolazioniBase({ quadro: 1 })));
  // Un progetto salvato prima della 1.4.0 non ha queste voci
  const vecchie = regolazioniBase() as unknown as Record<string, unknown>; for (const k of Object.keys(vecchie)) if (k.startsWith('quadro')) delete vecchie[k]; const n = conPreset(vecchie as never, PRESET.find((x) => x.id === 'blu')!.valori); assert.deepEqual([n.quadro, n.quadroDettagli, n.quadroTinta], [0, 50, 60]);
});
