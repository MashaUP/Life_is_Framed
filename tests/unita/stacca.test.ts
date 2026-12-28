// «Aggiungi i tuoi PNG»: lo sfondo va via da solo quando è uno sfondo, e una foto resta com'è.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sfondoDi, togliSfondo, type PixelRgba } from '../../src/immagini/stacca.ts';

type C = readonly [number, number, number, number?];
/** Un'immagine 120 × 90 colorata punto per punto. */
function fai(f: (x: number, y: number) => C, w = 120, h = 90): PixelRgba { const dati = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x, y), i = (y * w + x) * 4; dati[i] = c[0]; dati[i + 1] = c[1]; dati[i + 2] = c[2]; dati[i + 3] = c[3] ?? 255; } return { w, h, dati }; }
const px = (p: PixelRgba, x: number, y: number): number[] => [...p.dati.subarray((y * p.w + x) * 4, (y * p.w + x) * 4 + 4)];
/** Quanto si è dentro un anello largo «s», con il bordo morbido di un disegno vero. */
const anello = (x: number, y: number, r = 24, s = 4): number => Math.max(0, Math.min(1, s / 2 + 0.5 - Math.abs(Math.hypot(x - 60, y - 45) - r)));

test('un disegno bianco sul nero diventa solo linee bianche', () => {
  const p = fai((x, y) => { const v = Math.round(anello(x, y) * 255); return [v, v, v]; }), r = togliSfondo(p)!; assert.equal(r.tipo, 'linee');
  assert.ok(r.w < 60 && r.h < 60, `i margini vuoti vanno via: ${r.w} × ${r.h}`); assert.deepEqual(px(r, Math.floor(r.w / 2), Math.floor(r.h / 2)).at(3), 0, 'dentro l’anello non c’è più il nero');
  let forti = 0; for (let i = 0; i < r.dati.length; i += 4) { if (r.dati[i + 3]! > 200) forti++; if (r.dati[i + 3]! > 0) assert.deepEqual([...r.dati.subarray(i, i + 3)], [255, 255, 255], 'nessun alone grigio intorno'); } assert.ok(forti > 350, `linee piene: ${forti}`);
});
test('un disegno nero sul bianco resta nero, senza il foglio', () => {
  const r = togliSfondo(fai((x, y) => { const v = Math.round(255 - anello(x, y) * 255); return [v, v, v]; }))!; assert.equal(r.tipo, 'linee'); assert.equal(px(r, Math.floor(r.w / 2), Math.floor(r.h / 2))[3], 0);
  const i = r.dati.findIndex((v, k) => k % 4 === 3 && v > 240); assert.deepEqual([...r.dati.subarray(i - 3, i)], [0, 0, 0]);
});
test('una figura a colori su tinta unita si stacca, e il bianco che ha dentro resta', () => {
  // Un disco rosso con un occhio bianco, su fondo bianco
  const r = togliSfondo(fai((x, y) => { const d = Math.hypot(x - 60, y - 45); return d < 6 ? [255, 255, 255] : d < 26 ? [214, 48, 52] : [253, 253, 252]; }))!; assert.equal(r.tipo, 'unito');
  const c = Math.floor(r.w / 2); assert.deepEqual(px(r, c, Math.floor(r.h / 2)), [255, 255, 255, 255], 'l’occhio non è diventato un buco'); assert.deepEqual(px(r, 0, 0)[3], 0, 'gli angoli sono vuoti'); assert.equal(px(r, c, Math.floor(r.h / 2) - 14)[3], 255);
});
test('i finti quadretti trasparenti spariscono, anche dentro il disegno', () => {
  const r = togliSfondo(fai((x, y) => { const d = Math.hypot(x - 60, y - 45); if (d > 20 && d < 30) return [40, 90, 200]; const q = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? 204 : 255; return [q, q, q]; }))!; assert.equal(r.tipo, 'quadretti');
  assert.equal(px(r, Math.floor(r.w / 2), Math.floor(r.h / 2))[3], 0, 'il buco dell’anello è vuoto'); assert.equal(px(r, 0, 0)[3], 0); const pieni = r.dati.filter((v, i) => i % 4 === 3 && v > 200).length; assert.ok(pieni > 1300, `l’anello c’è ancora: ${pieni}`);
});
test('un PNG già trasparente perde solo i margini', () => {
  const p = fai((x, y) => (x > 40 && x < 70 && y > 30 && y < 50 ? [10, 200, 90, 255] : [0, 0, 0, 0])), r = togliSfondo(p)!; assert.equal(r.tipo, 'trasparente'); assert.ok(r.w <= 33 && r.h <= 23, `${r.w} × ${r.h}`);
  assert.equal(togliSfondo(fai((x, y) => (x > 0 && y > 0 && x < 119 && y < 89 && (x + y) % 9 ? [10, 200, 90, 255] : [0, 0, 0, 0]))), null, 'se è già a filo non si rifà');
});
test('una foto non si tocca', () => {
  const foto = fai((x, y) => [Math.round(90 + 80 * Math.sin(x / 9) + y * 0.6), Math.round(110 + 60 * Math.cos(y / 7)), Math.round(70 + x)]); assert.equal(sfondoDi(foto), null); assert.equal(togliSfondo(foto), null);
  // Un ritratto in bianco e nero su fondo bianco ha tante mezze tinte: non è un disegno a linee, e dentro resta pieno
  const r = togliSfondo(fai((x, y) => { const d = Math.hypot(x - 60, y - 45); if (d > 34) return [252, 252, 252]; const v = Math.round(110 + 70 * Math.sin(x / 11) + 20 * Math.cos(y / 5)); return [v, v, v]; }))!; assert.equal(r.tipo, 'unito'); assert.equal(px(r, Math.floor(r.w / 2), Math.floor(r.h / 2))[3], 255);
});
