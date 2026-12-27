import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { campoBordi, ragnatela, strada } from '../../src/maschere/forbici.ts';
import { contorniDi, daPunti, inPunti } from '../../src/maschere/contorni.ts';
import { campoDistanza, dilata } from '../../src/maschere/distanza.ts';
import { aderisci, bacchetta, ritagliaGuidato, type Pixel } from '../../src/maschere/guidata.ts';
import { componi, comprimi, espandi, inverti, leviga, misuraMaschera, passata, riempiBuchi, riempiPoligono, riquadroMaschera, sfuma, togliIsole, vuota, type Maschera } from '../../src/maschere/maschera.ts';
import { tagliaGriglia } from '../../src/maschere/taglio.ts';
import { ellisse } from '../../src/nucleo/geometria.ts';
import { casuale } from '../../src/nucleo/rumore.ts';

const cerchio = (w: number, h: number, cx: number, cy: number, r: number): Maschera => { const m = vuota(w, h); riempiPoligono(m, ellisse(cx, cy, r, r, 128), true); return m; };
const piene = (m: Maschera): number => m.dati.reduce((s, v) => s + (v > 127 ? 1 : 0), 0);
const iou = (a: Maschera, b: Maschera): number => { let i = 0, u = 0; for (let k = 0; k < a.dati.length; k++) { const x = a.dati[k]! > 127, y = b.dati[k]! > 127; if (x && y) i++; if (x || y) u++; } return i / u; };
/** Un disco rosso su prato verde, con rumore e una sfumatura di luce. */
function scena(w = 240, h = 180, cx = 120, cy = 90, r = 50): { p: Pixel; vera: Maschera } {
  const c = casuale(7), dati = new Uint8ClampedArray(w * h * 4), vera = cerchio(w, h, cx, cy, r);
  for (let i = 0; i < w * h; i++) { const s = vera.dati[i]! / 255, n = (c() - 0.5) * 26, l = ((i % w) / w) * 24; dati.set([60 + 140 * s + n + l, 130 - 80 * s + n + l, 60 - 10 * s + n + l, 255], i * 4); }
  return { p: { w, h, dati }, vera };
}

describe('maschere', () => {
  it('compressione senza perdite su casi facili e difficili', () => {
    const c = casuale(3), casi: Maschera[] = [vuota(17, 9), inverti(vuota(33, 21)), cerchio(120, 80, 60, 40, 30), sfuma(cerchio(90, 90, 45, 45, 30), 6), { w: 64, h: 64, dati: Uint8Array.from({ length: 4096 }, () => Math.floor(c() * 256)) }];
    for (const m of casi) { const b = comprimi(m), t = espandi(b); assert.equal(t.w, m.w); assert.equal(t.h, m.h); assert.deepEqual(t.dati, m.dati); }
    const grande = cerchio(1536, 1024, 700, 500, 300); assert.ok(comprimi(grande).length < grande.dati.length / 100, 'una sagoma semplice pesa meno di un centesimo');
    assert.throws(() => espandi(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])));
  });
  it('una maschera rovinata a metà non va in ciclo infinito', () => { const b = comprimi(cerchio(200, 200, 100, 100, 80)); const t = espandi(b.slice(0, 40)); assert.equal(t.dati.length, 40000); });
  it('il poligono riempie l’area giusta e i buchi restano vuoti', () => {
    const m = cerchio(300, 300, 150, 150, 100); assert.ok(Math.abs(piene(m) - Math.PI * 1e4) < 200);
    riempiPoligono(m, ellisse(150, 150, 40, 40, 96), false); assert.equal(m.dati[150 * 300 + 150], 0); assert.ok(Math.abs(piene(m) - Math.PI * (1e4 - 1600)) < 260);
  });
  it('pennello e gomma toccano solo il riquadro dichiarato', () => {
    const m = vuota(200, 120), r = passata(m, { x: 40, y: 60, r: 12 }, { x: 150, y: 60, r: 12 }, 1, true);
    for (let y = 0; y < 120; y++) for (let x = 0; x < 200; x++) if (m.dati[y * 200 + x]) assert.ok(x >= r.x && y >= r.y && x <= r.x + r.w && y <= r.y + r.h);
    assert.ok(piene(m) > 2600); passata(m, { x: 90, y: 60, r: 30 }, { x: 90, y: 60, r: 30 }, 1, false); assert.equal(m.dati[60 * 200 + 90], 0); assert.ok(m.dati[60 * 200 + 40]! > 200);
  });
  it('unione, sottrazione, incrocio, inversione', () => {
    const a = cerchio(100, 100, 40, 50, 25), b = cerchio(100, 100, 60, 50, 25), q = (y: number, x: number, m: Maschera): number => m.dati[y * 100 + x]!;
    assert.equal(q(50, 50, componi(a, b, 'incrocia')), 255); assert.equal(q(50, 20, componi(a, b, 'incrocia')), 0); assert.equal(q(50, 80, componi(a, b, 'aggiungi')), 255); assert.equal(q(50, 50, componi(a, b, 'togli')), 0); assert.equal(piene(inverti(a)), 10000 - piene(a));
  });
  it('distanza: uguale al calcolo a forza bruta', () => {
    const m = cerchio(60, 50, 30, 25, 14), d = campoDistanza(m);
    for (const [x, y] of [[30, 25], [5, 5], [55, 40], [30, 9], [18, 25]] as const) {
      let min = Infinity; const dentro = m.dati[y * 60 + x]! > 127;
      for (let j = 0; j < 50; j++) for (let i = 0; i < 60; i++) if ((m.dati[j * 60 + i]! > 127) !== dentro) min = Math.min(min, Math.hypot(i - x, j - y));
      assert.ok(Math.abs(Math.abs(d[y * 60 + x]!) - min) < 1.1, `in ${x},${y}: ${d[y * 60 + x]} contro ${min}`);
    }
    assert.ok(piene(dilata(m, 6)) > piene(m) + 500); assert.ok(piene(dilata(m, -6)) < piene(m) - 350);
  });
  it('contorni: anelli chiusi, area giusta, buco riconosciuto', () => {
    const m = cerchio(400, 300, 200, 150, 90); riempiPoligono(m, ellisse(200, 150, 35, 35, 96), false);
    const l = contorniDi(m); assert.equal(l.length, 2); assert.ok(l.every((x) => x.chiusa)); const a = l.map((x) => Math.abs(x.area) * 400 * 300).sort((x, y) => y - x);
    assert.ok(Math.abs(a[0]! - Math.PI * 8100) / (Math.PI * 8100) < 0.03); assert.ok(Math.abs(a[1]! - Math.PI * 1225) / (Math.PI * 1225) < 0.08); assert.ok(l[0]!.area * l[1]!.area < 0, 'il buco ha segno opposto');
    assert.equal(contorniDi(m, { soloEsterno: true }).length, 1);
  });
  it('contorno che esce dalla foto: niente linee lungo il bordo', () => {
    const l = contorniDi(cerchio(200, 200, 0, 100, 60)); assert.equal(l.length, 1); assert.equal(l[0]!.chiusa, false);
  });
  it('punti modificabili: andata e ritorno conservano la forma', () => { const m = cerchio(300, 300, 150, 150, 90), t = daPunti(inPunti(m), 300, 300); assert.ok(iou(m, t) > 0.97, String(iou(m, t))); });
  it('isole e buchi si puliscono', () => {
    const m = cerchio(200, 200, 100, 100, 60); riempiPoligono(m, ellisse(15, 15, 5, 5), true); riempiPoligono(m, ellisse(100, 100, 6, 6), false);
    const p = riempiBuchi(togliIsole(m)); assert.equal(p.dati[15 * 200 + 15], 0); assert.equal(p.dati[100 * 200 + 100], 255); assert.deepEqual(contorniDi(p).length, 1);
  });
  it('riquadro in frazioni e misura massima della maschera', () => {
    const r = riquadroMaschera(cerchio(200, 100, 100, 50, 25))!; assert.ok(Math.abs(r.riquadro.x - 0.375) < 0.01 && Math.abs(r.riquadro.w - 0.25) < 0.015); assert.equal(riquadroMaschera(vuota(50, 50)), null);
    assert.deepEqual(misuraMaschera(6000, 4000), { w: 1536, h: 1024 }); assert.deepEqual(misuraMaschera(800, 600), { w: 800, h: 600 });
  });
  it('levigare non sposta la sagoma', () => { const m = cerchio(200, 200, 100, 100, 60), l = leviga(m, 6); assert.ok(iou(m, l) > 0.95); });
});

describe('selezione sulla foto', () => {
  it('taglio minimo: separa due zone deboli lungo il collo più stretto', () => {
    const w = 9, h = 5, n = w * h, t = new Float32Array(n), v = [0, 1, 2, 3].map(() => new Float32Array(n).fill(1)) as [Float32Array, Float32Array, Float32Array, Float32Array];
    for (let y = 0; y < h; y++) { t[y * w] = 50; t[y * w + 8] = -50; for (const q of v) q[y * w + 4] = 0.01; }
    const r = tagliaGriglia(w, h, t, v); for (let y = 0; y < h; y++) { assert.ok(r[y * w + 1]); assert.ok(!r[y * w + 7]); }
  });
  it('guidata: dal rettangolo trova il disco', () => { const { p, vera } = scena(), m = ritagliaGuidato(p, { riquadro: { x: 0.22, y: 0.12, w: 0.56, h: 0.76 } } as Parameters<typeof ritagliaGuidato>[1]); const q = iou(ridimensionata(m, p), vera); assert.ok(q > 0.94, `sovrapposizione ${q.toFixed(3)}`); });
  it('bacchetta: prende il colore toccato e si ferma al bordo', () => { const { p, vera } = scena(), m = riempiBuchi(bacchetta(p, 120, 90, 34)); assert.ok(iou(m, vera) > 0.9, String(iou(m, vera))); });
  it('aderisci: una maschera larga rientra sul bordo vero', () => { const { p, vera } = scena(), larga = cerchio(240, 180, 122, 91, 55), m = aderisci(p, larga, 9); assert.ok(iou(m, vera) > iou(larga, vera), `${iou(m, vera)} contro ${iou(larga, vera)}`); });
  it('lazo magnetico: la strada segue il bordo del disco', () => {
    const { p } = scena(), r = ragnatela(campoBordi(p), { x: 170, y: 90 }, 120), s = strada(r, { x: 120, y: 40 });
    assert.ok(s.length > 20); const fuori = s.slice(4, -4).map((q) => Math.abs(Math.hypot(q.x - 120, q.y - 90) - 50)); assert.ok(fuori.reduce((a, b) => a + b, 0) / fuori.length < 3, 'resta entro tre pixel dal bordo');
  });
});
function ridimensionata(m: Maschera, p: Pixel): Maschera { if (m.w === p.w && m.h === p.h) return m; const o = vuota(p.w, p.h); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) o.dati[y * p.w + x] = m.dati[Math.min(m.h - 1, Math.floor((y * m.h) / p.h)) * m.w + Math.min(m.w - 1, Math.floor((x * m.w) / p.w))]!; return o; }
