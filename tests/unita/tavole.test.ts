// Riquadri di storyboard e fumetti: spazio, margine e bordo cambiati tutti insieme.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { modello } from '../../src/modelli/modelli.ts';
import { conBordo, conMargine, conOrdine, conSpazio, inOrdine, misure, vignette } from '../../src/modelli/vignette.ts';
import { temaDi } from '../../src/nucleo/valori.ts';
import type { ElFoto, Pagina } from '../../src/nucleo/tipi.ts';

const T = temaDi('gesso'), FOTO = Array.from({ length: 6 }, (_, i) => ({ id: `f${i}`, w: i % 2 ? 3000 : 2000, h: i % 2 ? 2000 : 3000, nome: `Foto ${i}` }));
const TAVOLE = ['storyboard-6', 'fumetto-4', 'fumetto-dinamico', 'striscia', 'tavola-panorama'], crea = (k: string): Pagina => modello(k)!.crea(T, FOTO)[0]!;
const lati = (f: ElFoto): number[] => [f.x - f.w / 2, f.y - f.h / 2, f.x + f.w / 2, f.y + f.h / 2], contorno = (p: Pagina): number[] => { const r = vignette(p).map(lati); return [Math.min(...r.map((x) => x[0]!)), Math.min(...r.map((x) => x[1]!)), Math.max(...r.map((x) => x[2]!)), Math.max(...r.map((x) => x[3]!))]; };
const vicini = (a: readonly number[], b: readonly number[], d: number, cosa: string): void => a.forEach((x, i) => assert.ok(Math.abs(x - b[i]!) <= d, `${cosa}: ${x} e ${b[i]}`));
/** Quanto sono deformate le foto: 1 vuol dire per niente. */
const forma = (f: ElFoto): number => (f.origine.w * f.ritaglio.w) / (f.origine.h * f.ritaglio.h) / (f.w / f.h);

describe('tavole', () => {
  for (const k of TAVOLE) it(`${k}: lo spazio cambia, il contorno resta fermo, le foto non si deformano`, () => {
    const p = crea(k), prima = misure(p)!; assert.ok(prima, 'è una tavola');
    for (const g of [0, 8, 60, 100]) {
      const q = conSpazio(p, g), m = misure(q)!; assert.ok(m, `resta una tavola con ${g}`); assert.ok(Math.abs(m.spazio - g) <= 1, `spazio ${m.spazio}, volevo ${g}`); vicini(contorno(q), contorno(p), 0.5, 'contorno');
      for (const f of vignette(q)) { assert.ok(Math.abs(forma(f) - 1) < 0.005, `foto deformata: ${forma(f)}`); const { x, y, w, h } = f.ritaglio; assert.ok(x >= -1e-9 && y >= -1e-9 && x + w <= 1 + 1e-9 && y + h <= 1 + 1e-9); }
    }
    // Andata e ritorno: si torna dov'era, anche le foto e ciò che sta intorno
    let q = p; for (const g of [30, 70, 5, 90, prima.spazio]) q = conSpazio(q, g); vicini(vignette(q).flatMap(lati), vignette(p).flatMap(lati), 0.6, 'riquadri'); vicini(q.elementi.flatMap((e) => [e.x, e.y]), p.elementi.flatMap((e) => [e.x, e.y]), 1.5, 'elementi'); vicini(vignette(q).flatMap((f) => [f.ritaglio.w, f.ritaglio.h]), vignette(p).flatMap((f) => [f.ritaglio.w, f.ritaglio.h]), 0.004, 'ritagli');
  });
  it('il margine si allarga su tutti i lati e lo spazio resta quello', () => { for (const k of TAVOLE) { const p = crea(k), m = misure(p)!, q = conMargine(p, 100), n = misure(q)!; assert.ok(Math.abs(n.margine - 100) <= 1, `${k}: margine ${n.margine}`); assert.ok(Math.abs(n.spazio - m.spazio) <= 1, `${k}: spazio ${n.spazio}, era ${m.spazio}`); for (const f of vignette(q)) assert.ok(Math.abs(forma(f) - 1) < 0.005); } });
  it('le didascalie dello storyboard seguono il loro riquadro', () => { const p = crea('storyboard-6'), q = conSpazio(p, 100), sotto = (x: Pagina): number[] => { const v = vignette(x), t = x.elementi.filter((e) => e.tipo === 'testo'); return t.map((e, i) => e.y - lati(v[i]!)[3]!); }; assert.equal(sotto(p).length, 6); vicini(sotto(q), sotto(p), 0.5, 'distanza dal riquadro'); const v = vignette(q); q.elementi.filter((e) => e.tipo === 'testo').forEach((e, i) => vicini([e.x, e.w], [v[i]!.x, v[i]!.w], 0.5, 'larga quanto il riquadro')); });
  it('ordine del racconto: la foto si sposta con la sua didascalia, i numeri restano in fila', () => {
    const p = crea('storyboard-6'), l = inOrdine(p); assert.deepEqual(l.map((f) => f.numero), ['1', '2', '3', '4', '5', '6']); let n = 0; const con = { ...p, elementi: p.elementi.map((e) => (e.tipo === 'testo' ? { ...e, testo: `Didascalia ${++n}` } : e)) };
    const q = conOrdine(con, 0, 3), d = inOrdine(q), sotto = (i: number): string => { const f = d[i]!, t = q.elementi.filter((e) => e.tipo === 'testo').reduce((a, b) => (Math.hypot(b.x - f.x, b.y - f.y - f.h / 2) < Math.hypot(a.x - f.x, a.y - f.y - f.h / 2) ? b : a)); return t.tipo === 'testo' ? t.testo : ''; };
    assert.deepEqual(d.map((f) => f.risorsa), ['f1', 'f2', 'f3', 'f0', 'f4', 'f5']); assert.deepEqual(d.map((f) => f.numero), ['1', '2', '3', '4', '5', '6']); assert.deepEqual([0, 1, 2, 3, 4, 5].map(sotto), ['Didascalia 2', 'Didascalia 3', 'Didascalia 4', 'Didascalia 1', 'Didascalia 5', 'Didascalia 6']);
    vicini(d.flatMap(lati), l.flatMap(lati), 0.01, 'i posti restano quelli'); vicini(vignette(conOrdine(q, 3, 0)).flatMap(lati), vignette(p).flatMap(lati), 0.01, 'e si torna indietro');
    // Tavola con riquadri di misure diverse: la foto si adatta senza deformarsi
    const g = conOrdine(crea('tavola-panorama'), 0, 2); assert.deepEqual(inOrdine(g).map((f) => f.risorsa), ['f1', 'f2', 'f0', 'f3']); for (const f of vignette(g)) assert.ok(Math.abs(forma(f) - 1) < 0.005, `foto deformata: ${forma(f)}`);
  });
  it('un bordo solo per tutti, anche per chi non ce l’ha', () => { const p = crea('fumetto-4'), l = vignette(p), nudo = { ...p, elementi: p.elementi.map((e) => (e.id === l[0]!.id && e.tipo === 'foto' ? { ...e, cornice: { ...e.cornice, tipo: 'nessuna' as const } } : e)) }, q = conBordo(nudo, { spessore: 14, colore: '#ff0000' }); for (const f of vignette(q)) { assert.equal(f.cornice.tipo, 'fumetto'); assert.equal(f.cornice.spessore, 14); assert.equal(f.cornice.colore, '#ff0000'); } });
  it('una scena normale e un muro con le istantanee storte non sono tavole', () => { assert.equal(misure(modello('esplora')!.crea(T, FOTO)[0]!), null); assert.equal(misure(modello('muro-parete')!.crea(T, [])[0]!), null); });
});
