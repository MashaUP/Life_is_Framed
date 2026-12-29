// Suoni e musica originali, calcolati campione per campione: niente registrazioni e niente licenze. Funzioni pure, senza browser.
// Ambienti e musiche sono anelli: la coda dell'ultima nota finisce sull'inizio, così ripetendoli non si sente il punto di giunzione.
import { t } from '../nucleo/lingue.ts';
import { casuale } from '../nucleo/rumore.ts';

export const CAMPIONI = 48_000;
export interface Onda { s: Float32Array; d: Float32Array }
type Caso = () => number;
export type GenereSuono = 'ambiente' | 'effetto' | 'musica';
export interface SuonoPronto { chiave: string; genere: GenereSuono; nome: string; spiega: string; disegno: string; /** Un tempo diverso a ogni versione: con il seme cambiano tonalità, melodia, ritmo dei rumori. */ fai: (seme: number) => Onda }

const DUEPI = Math.PI * 2, vuota = (sec: number): Onda => { const n = Math.round(sec * CAMPIONI); return { s: new Float32Array(n), d: new Float32Array(n) }; };
const nota = (m: number): number => 440 * 2 ** ((m - 69) / 12);

// ── Mattoni ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Posa un suono breve in un anello, girando intorno alla fine. «lato» va da -1 (sinistra) a 1 (destra). */
function posa(o: Onda, x: Float32Array, quando: number, forza: number, lato = 0): void {
  const n = o.s.length, a = ((lato + 1) * Math.PI) / 4, gs = Math.cos(a) * forza * 1.2, gd = Math.sin(a) * forza * 1.2; let j = Math.round(quando * CAMPIONI) % n; if (j < 0) j += n;
  for (let i = 0; i < x.length; i++) { const v = x[i]!; o.s[j]! += v * gs; o.d[j]! += v * gd; if (++j === n) j = 0; }
}
const rumore = (n: number, r: Caso): Float32Array => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = r() * 2 - 1; return x; };

/** Filtro a due poli: lascia passare le frequenze basse, le alte, o una fascia. */
function filtra(x: Float32Array, tipo: 'basse' | 'alte' | 'fascia', hz: number, q = 0.707): Float32Array {
  const w = (DUEPI * Math.min(hz, CAMPIONI * 0.45)) / CAMPIONI, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b = tipo === 'basse' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : tipo === 'alte' ? [(1 + c) / 2, -(1 + c), (1 + c) / 2] : [al, 0, -al], b0 = b[0]! / a0, b1 = b[1]! / a0, b2 = b[2]! / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i]!, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
/** Una curva lenta e irregolare tra 0 e 1, che torna al punto di partenza: serve a non sentire le ripetizioni. */
function lenta(n: number, giri: number, r: Caso): (i: number) => number { const v = Array.from({ length: Math.max(2, giri) }, () => r()); return (i) => { const p = (i / n) * v.length, k = Math.floor(p) % v.length, f = p - Math.floor(p), u = f * f * (3 - 2 * f); return v[k]! * (1 - u) + v[(k + 1) % v.length]! * u; }; }
/** Un anello di rumore continuo: si calcola un po' di più e si fonde la fine con l'inizio. */
function fruscio(sec: number, r: Caso, lavora: (x: Float32Array) => Float32Array): Float32Array {
  const n = Math.round(sec * CAMPIONI), k = Math.round(1.5 * CAMPIONI), x = lavora(rumore(n + k, r)), y = x.slice(0, n); for (let i = 0; i < k; i++) { const u = i / k; y[i] = x[i]! * Math.sin((u * Math.PI) / 2) + x[n + i]! * Math.cos((u * Math.PI) / 2); } return y;
}
/** Un colpo che si spegne: un'onda pura con il suo decadimento. */
function colpo(hz: number, sec: number, spegni: number, fase = 0): Float32Array { const n = Math.round(sec * CAMPIONI), x = new Float32Array(n), k = Math.exp(-1 / (spegni * CAMPIONI)); let g = 1; for (let i = 0; i < n; i++) { x[i] = Math.sin((DUEPI * hz * i) / CAMPIONI + fase) * g; g *= k; } for (let i = 0; i < 96 && i < n; i++) { x[i]! *= i / 96; x[n - 1 - i]! *= i / 96; } return x; }
const somma = (...l: [Float32Array, number][]): Float32Array => { const x = new Float32Array(Math.max(...l.map(([v]) => v.length))); for (const [v, g] of l) for (let i = 0; i < v.length; i++) x[i]! += v[i]! * g; return x; };
const sagoma = (x: Float32Array, f: (u: number) => number): Float32Array => { for (let i = 0; i < x.length; i++) x[i]! *= f(i / x.length); return x; };

/** Una corda pizzicata (Karplus e Strong): un soffio di rumore gira in una linea lunga quanto l'onda e perde le punte a ogni giro. */
export function corda(hz: number, sec: number, lucida: number, r: Caso): Float32Array {
  const periodo = CAMPIONI / hz, s = 0.5 - lucida * 0.3, n = Math.floor(periodo - s - 0.1), d = periodo - s - n, C = (1 - d) / (1 + d), T60 = Math.max(0.9, 5.2 - Math.log2(hz / 82) * 1.05), g = 10 ** ((-3 * periodo) / CAMPIONI / T60), b = new Float32Array(n), x = new Float32Array(Math.round(sec * CAMPIONI));
  const giro = filtra(rumore(n * 3, r).map((_, i, x) => x[i % n]!), 'basse', Math.min(8500, hz * (4 + lucida * 15) + 900)); for (let i = 0; i < n; i++) b[i] = giro[2 * n + i]!; // le dita non sono un plettro: attacco più scuro
  const dito = Math.max(1, Math.round(n * 0.18)), c = b.slice(); let media = 0; for (let i = 0; i < n; i++) { b[i] = c[i]! - c[(i - dito + n) % n]! * 0.8; media += b[i]!; } media /= n; let max = 1e-6; for (let i = 0; i < n; i++) { b[i]! -= media; max = Math.max(max, Math.abs(b[i]!)); } for (let i = 0; i < n; i++) b[i]! /= max;
  let p = 0, u = 0, ax = 0, ay = 0; for (let i = 0; i < x.length; i++) { const v = b[p]!, l = g * ((1 - s) * v + s * u); u = v; const y = C * l + ax - C * ay; ax = l; ay = y; b[p] = y; if (++p === n) p = 0; x[i] = v; }
  const coda = Math.min(x.length, 2400); for (let i = 0; i < coda; i++) x[x.length - 1 - i]! *= i / coda; for (let i = 0; i < 60; i++) x[i]! *= Math.sin((i / 60) * Math.PI * 0.5) ** 2; return x;
}
/** Una stanza: quattro echi che si rincorrono e due che li confondono. Si fa girare due volte, e si tiene la seconda: così la coda sta già nell'inizio. */
function stanza(o: Onda, quanto: number, grande = 0.8, anello = true): Onda {
  for (const [k, x] of [o.s, o.d].entries()) {
    const n = x.length, linee = [1557, 1617, 1491, 1422].map((l) => ({ b: new Float32Array(l + k * 23), p: 0, m: 0 })), sparsi = [225, 556].map((l) => ({ b: new Float32Array(l + k * 23), p: 0 })), y = new Float32Array(n);
    for (let giro = anello ? 0 : 1; giro < 2; giro++) for (let i = 0; i < n; i++) {
      const v = x[i]! * 0.25; let q = 0; for (const c of linee) { const z = c.b[c.p]!; c.m = z * 0.72 + c.m * 0.28; c.b[c.p] = v + c.m * grande; if (++c.p === c.b.length) c.p = 0; q += z; }
      for (const c of sparsi) { const z = c.b[c.p]!, w = q + z * 0.5; c.b[c.p] = w; q = z - w * 0.5; if (++c.p === c.b.length) c.p = 0; } if (giro) y[i] = q;
    }
    for (let i = 0; i < n; i++) x[i] = x[i]! * (1 - quanto * 0.4) + y[i]! * quanto;
  }
  return o;
}
/** La cassa della chitarra: gonfia due zone basse e toglie la polvere in alto. */
function cassa(o: Onda): Onda {
  for (const x of [o.s, o.d]) { const n = x.length, due = new Float32Array(n * 2); due.set(x); due.set(x, n); const a = filtra(due.slice(), 'fascia', 104, 1.1), b = filtra(due.slice(), 'fascia', 208, 1.3), c = filtra(due, 'basse', 6800); for (let i = 0; i < n; i++) x[i] = c[n + i]! + a[n + i]! * 0.42 + b[n + i]! * 0.3; } return o;
}
/** Volume giusto: forte abbastanza, senza mai toccare il massimo. */
function pari(o: Onda, medio: number, punta = 0.86): Onda {
  let q = 0, max = 0, ms = 0, md = 0; const n = o.s.length; for (let i = 0; i < n; i++) { ms += o.s[i]!; md += o.d[i]!; } ms /= n; md /= n; for (let i = 0; i < n; i++) { const a = (o.s[i]! -= ms), b = (o.d[i]! -= md); q += a * a + b * b; max = Math.max(max, Math.abs(a), Math.abs(b)); }
  const g = Math.min(medio / Math.sqrt(q / (2 * n) || 1), (punta * 1.6) / (max || 1)); for (const x of [o.s, o.d]) for (let i = 0; i < n; i++) { const v = x[i]! * g; x[i] = Math.abs(v) < punta * 0.6 ? v : Math.sign(v) * punta * (0.6 + 0.4 * Math.tanh((Math.abs(v) / punta - 0.6) / 0.4)); } return o; // le punte si arrotondano invece di tagliarsi
}
/** Negli effetti non c'è anello: si comincia e si finisce nel silenzio. */
const sfuma = (o: Onda, coda = 0.06): Onda => { const n = o.s.length, k = Math.round(coda * CAMPIONI); for (const x of [o.s, o.d]) { for (let i = 0; i < 64; i++) x[i]! *= i / 64; for (let i = 0; i < k; i++) x[n - 1 - i]! *= i / k; } return o; };

// ── Ambienti ────────────────────────────────────────────────────────────────────────────────────────────────

function pioggia(seme: number): Onda {
  const r = casuale(seme * 7919 + 11), S = 24, o = vuota(S), n = o.s.length;
  for (const x of [o.s, o.d]) { const alto = fruscio(S, r, (v) => filtra(filtra(v, 'alte', 900), 'basse', 7800)), basso = fruscio(S, r, (v) => filtra(v, 'basse', 420)), l = lenta(n, 7, r); for (let i = 0; i < n; i++) x[i] = alto[i]! * (0.3 + l(i) * 0.16) + basso[i]! * 0.12; }
  for (let i = 0; i < 900; i++) { const f = 900 + r() ** 2 * 3600; posa(o, colpo(f, 0.035, 0.003 + r() * 0.006), r() * S, 0.05 + r() ** 4 * 0.4, r() * 2 - 1); } return pari(o, 0.11);
}
function vento(seme: number): Onda {
  const r = casuale(seme * 7919 + 23), S = 26, o = vuota(S), n = o.s.length;
  for (const x of [o.s, o.d]) { const fasce = [190, 340, 610].map((f) => ({ v: fruscio(S, r, (v) => filtra(filtra(v, 'fascia', f, 2.4), 'fascia', f * 1.05, 1.6)), l: lenta(n, 9 + Math.round(r() * 5), r) })); for (const { v, l } of fasce) for (let i = 0; i < n; i++) { const a = l(i); x[i]! += v[i]! * a * a * 3; } } return pari(o, 0.12);
}
function mare(seme: number): Onda {
  const r = casuale(seme * 7919 + 37), S = 30, o = vuota(S), n = o.s.length, onde = [0, 9.6, 19.8].map((x) => ({ x: x + r() * 1.2, l: 7.4 + r() * 1.6, f: 0.8 + r() * 0.35 }));
  for (const [k, x] of [o.s, o.d].entries()) { const sch = fruscio(S, r, (v) => filtra(filtra(v, 'alte', 700), 'basse', 6500)), fondo = fruscio(S, r, (v) => filtra(v, 'basse', 260)); for (let i = 0; i < n; i++) { let a = 0.05; for (const q of onde) { let t = i / CAMPIONI - q.x - k * 0.25; if (t < 0) t += S; const u = t / q.l; if (u < 1) a += (u < 0.32 ? (u / 0.32) ** 2 : (1 - (u - 0.32) / 0.68) ** 1.7) * q.f; } x[i] = sch[i]! * a * 0.4 + fondo[i]! * (0.35 + a * 0.6); } } return pari(o, 0.13);
}
function grilli(seme: number): Onda {
  const r = casuale(seme * 7919 + 41), S = 24, o = vuota(S);
  for (const x of [o.s, o.d]) { const f = fruscio(S, r, (v) => filtra(v, 'basse', 520)); for (let i = 0; i < x.length; i++) x[i] = f[i]! * 0.05; }
  for (let g = 0; g < 5; g++) { const f = 3900 + r() * 1100, passo = S / Math.round(S / (0.46 + r() * 0.5)), lato = r() * 1.8 - 0.9, forza = 0.1 + r() * 0.22, colpi = 2 + Math.round(r() * 2); for (let t = r() * passo; t < S; t += passo) if (r() > 0.07) for (let c = 0; c < colpi; c++) posa(o, sagoma(colpo(f * (1 - c * 0.004), 0.022, 1), (u) => Math.sin(u * Math.PI) ** 1.4), t + c * 0.031, forza, lato); } return pari(o, 0.07);
}
function uccellini(seme: number): Onda {
  const r = casuale(seme * 7919 + 53), S = 26, o = vuota(S), n = o.s.length;
  for (const x of [o.s, o.d]) { const f = fruscio(S, r, (v) => filtra(filtra(v, 'alte', 250), 'basse', 2300)), l = lenta(n, 8, r); for (let i = 0; i < n; i++) x[i] = f[i]! * (0.035 + l(i) * 0.045); }
  const verso = (f0: number, f1: number, sec: number, trillo: number): Float32Array => { const m = Math.round(sec * CAMPIONI), x = new Float32Array(m); let fase = 0; for (let i = 0; i < m; i++) { const u = i / m, f = f0 + (f1 - f0) * u + Math.sin(DUEPI * trillo * u * sec) * f0 * 0.07; fase += (DUEPI * f) / CAMPIONI; x[i] = (Math.sin(fase) + 0.16 * Math.sin(2 * fase)) * Math.sin(u * Math.PI) ** 0.8; } return x; };
  for (let u = 0; u < 4; u++) { const base = 2300 + r() * 2400, lato = r() * 1.8 - 0.9, frase = Array.from({ length: 2 + Math.round(r() * 4) }, () => ({ a: 0.85 + r() * 0.4, b: 0.8 + r() * 0.5, s: 0.06 + r() * 0.13, p: 0.03 + r() * 0.09, tr: r() > 0.6 ? 28 + r() * 14 : 0 })), forza = 0.12 + r() * 0.3; for (let t = r() * 5; t < S - 1.4; t += 2.6 + r() * 5) { let q = t; for (const v of frase) { posa(o, verso(base * v.a, base * v.b, v.s, v.tr), q, forza * (0.7 + r() * 0.3), lato); q += v.s + v.p; } } } return pari(stanza(o, 0.22, 0.7), 0.06);
}
function fuoco(seme: number): Onda {
  const r = casuale(seme * 7919 + 61), S = 22, o = vuota(S), n = o.s.length;
  for (const x of [o.s, o.d]) { const b = fruscio(S, r, (v) => filtra(v, 'basse', 190)), m = fruscio(S, r, (v) => filtra(v, 'fascia', 750, 0.8)), l = lenta(n, 16, r); for (let i = 0; i < n; i++) x[i] = b[i]! * (0.5 + l(i) * 0.5) + m[i]! * 0.05 * l(i); }
  for (let i = 0; i < 340; i++) { const forte = r() ** 5, m = Math.round((0.004 + r() * 0.02) * CAMPIONI); posa(o, sagoma(filtra(rumore(m, r), 'fascia', 900 + r() * 4200, 1.4), (u) => Math.exp(-u * 6)), r() * S, 0.16 + forte * 1.7, r() * 1.2 - 0.6); } return pari(o, 0.1);
}
/** Un disco gira 33 volte e un terzo al minuto: il graffio torna ogni 1,8 secondi, e l'anello dura dodici giri giusti. */
function vinile(seme: number): Onda {
  const r = casuale(seme * 7919 + 71), giro = 1.8, S = giro * 12, o = vuota(S);
  for (const x of [o.s, o.d]) { const a = fruscio(S, r, (v) => filtra(filtra(v, 'alte', 1800), 'basse', 9000)), b = fruscio(S, r, (v) => filtra(v, 'basse', 85)); for (let i = 0; i < x.length; i++) x[i] = a[i]! * 0.05 + b[i]! * 0.3 * (0.8 + 0.2 * Math.sin((DUEPI * i) / (giro * CAMPIONI))); }
  const tic = (): Float32Array => sagoma(filtra(rumore(Math.round((0.0015 + r() * 0.004) * CAMPIONI), r), 'alte', 1500), (u) => Math.exp(-u * 5)); for (let i = 0; i < 260; i++) posa(o, tic(), r() * S, 0.12 + r() ** 5 * 0.45, r() - 0.5);
  for (const p of [r() * giro, r() * giro]) { const x = tic(); for (let g = 0; g < 12; g++) posa(o, x, p + g * giro, 0.28 + r() * 0.12, 0.2); } return pari(o, 0.05);
}

// ── Effetti ─────────────────────────────────────────────────────────────────────────────────────────────────

const soffio = (r: Caso, sec: number, hz: number, q: number, f: (u: number) => number): Float32Array => sagoma(filtra(rumore(Math.round(sec * CAMPIONI), r), 'fascia', hz, q), f);
function scatto(seme: number): Onda { const r = casuale(seme * 31 + 3), o = vuota(0.42), clic = (hz: number): Float32Array => soffio(r, 0.02, hz, 1.2, (u) => Math.exp(-u * 7)); posa(o, clic(3100), 0.02, 1.6, -0.1); posa(o, colpo(190, 0.05, 0.012), 0.022, 0.5); posa(o, clic(1900), 0.055, 0.9, 0.1); posa(o, clic(3600), 0.135, 1.8, 0.1); posa(o, colpo(150, 0.06, 0.014), 0.137, 0.55); posa(o, soffio(r, 0.09, 2600, 0.9, (u) => Math.sin(u * Math.PI) * 0.5), 0.17, 0.3); return pari(sfuma(o), 0.12, 0.8); }
function riavvolgi(seme: number): Onda {
  const r = casuale(seme * 31 + 7), S = 1.9, o = vuota(S), n = o.s.length;
  for (const [k, x] of [o.s, o.d].entries()) { const v = rumore(n, r); let a = 0, b = 0; for (let i = 0; i < n; i++) { const u = i / n, f = 260 * 2 ** (u * 4.1) * (1 + 0.16 * Math.sin(DUEPI * (9 + u * 16) * (i / CAMPIONI) + k)), g = Math.min(0.9, (DUEPI * f) / CAMPIONI); a += (v[i]! - a) * g; b += (a - b) * g; x[i] = (a - b) * (u ** 1.6) * (u > 0.93 ? (1 - u) / 0.07 : 1) * 1.5; } filtra(x, 'basse', 5200); }
  for (const [i, m] of [57, 64, 69].entries()) posa(o, corda(nota(m), 1.3, 0.6, r).reverse(), 0.42 + i * 0.03, 0.3, i - 1); return pari(sfuma(stanza(o, 0.2, 0.7, false)), 0.13, 0.85);
}
function pagina(seme: number): Onda { const r = casuale(seme * 31 + 13), S = 0.75, o = vuota(S); posa(o, soffio(r, 0.4, 3300, 0.7, (u) => Math.sin(u * Math.PI) ** 2), 0.04, 0.9, -0.4); posa(o, soffio(r, 0.3, 5200, 0.8, (u) => Math.sin(u * Math.PI) ** 1.5), 0.2, 0.7, 0.4); for (let i = 0; i < 26; i++) posa(o, soffio(r, 0.006, 2500 + r() * 4000, 1.5, (u) => Math.exp(-u * 5)), 0.06 + r() * 0.45, 0.2 + r() * 0.5, r() * 1.4 - 0.7); posa(o, soffio(r, 0.05, 700, 0.8, (u) => Math.exp(-u * 6)), 0.5, 0.8, 0.3); return pari(sfuma(o), 0.08, 0.7); }
const campana = (hz: number, sec: number): Float32Array => somma([colpo(hz, sec, sec * 0.3), 1], [colpo(hz * 2.003, sec * 0.8, sec * 0.16), 0.4], [colpo(hz * 5.41, sec * 0.3, sec * 0.045), 0.16]);
function avviso(seme: number): Onda { const r = casuale(seme * 31 + 17), o = vuota(2.4), b = 76 + Math.floor(r() * 5); posa(o, campana(nota(b), 1.8), 0.02, 0.6, -0.25); posa(o, campana(nota(b + 7), 1.9), 0.17, 0.55, 0.25); posa(o, campana(nota(b + 12), 1.6), 0.36, 0.22, 0); return pari(sfuma(stanza(o, 0.4, 0.82, false), 0.4), 0.09, 0.7); }
function scelta(seme: number): Onda { const r = casuale(seme * 31 + 19), S = 3.2, o = vuota(S), n = Math.round(1.6 * CAMPIONI), x = new Float32Array(n); let f = 0; for (let i = 0; i < n; i++) { f += (DUEPI * (38 + 44 * Math.exp(-i / 2600))) / CAMPIONI; x[i] = Math.sin(f) * Math.exp(-i / (0.5 * CAMPIONI)); } posa(o, x, 0.02, 1.1); for (const [i, m] of [45, 52, 57, 60].entries()) posa(o, corda(nota(m), 2.8, 0.35, r), 0.03 + i * 0.012, 0.42, i * 0.4 - 0.6); posa(o, soffio(r, 1.1, 2100, 0.6, (u) => (1 - u) ** 3), 0.02, 0.1); return pari(sfuma(stanza(o, 0.4, 0.84, false), 0.5), 0.13, 0.85); }
function tocco(seme: number): Onda { const r = casuale(seme * 31 + 23), o = vuota(0.14); posa(o, somma([colpo(1180, 0.06, 0.008), 1], [colpo(2360, 0.03, 0.004), 0.5]), 0.004, 0.8); posa(o, soffio(r, 0.006, 4200, 1, (u) => Math.exp(-u * 5)), 0.003, 0.5); return pari(sfuma(o, 0.03), 0.1, 0.6); }
function battito(seme: number): Onda { const r = casuale(seme * 31 + 29), giro = 0.96, o = vuota(giro * 5), b = (hz: number): Float32Array => somma([colpo(hz, 0.22, 0.05), 1], [colpo(hz * 1.9, 0.1, 0.022), 0.3]); for (let g = 0; g < 5; g++) { posa(o, b(56), g * giro + 0.05, 1 + r() * 0.08); posa(o, b(49), g * giro + 0.31, 0.72 + r() * 0.08); } return pari(o, 0.16, 0.85); }
function matita(seme: number): Onda { const r = casuale(seme * 31 + 31), S = 2.1, o = vuota(S); for (let t = 0.05; t < S - 0.25; ) { const d = 0.07 + r() * 0.14; posa(o, soffio(r, d, 3000 + r() * 2200, 0.9, (u) => Math.sin(u * Math.PI) ** 0.7 * (0.8 + 0.2 * Math.sin(u * d * 900))), t, 0.4 + r() * 0.5, Math.sin(t * 4) * 0.4); t += d + (r() > 0.8 ? 0.16 : 0.015); } return pari(sfuma(o), 0.07, 0.6); }
function bussa(seme: number): Onda { const r = casuale(seme * 31 + 37), o = vuota(1.5); for (const [i, t] of [0.05, 0.31, 0.6].entries()) { posa(o, somma([colpo(172 + r() * 8, 0.16, 0.028), 1], [colpo(318, 0.1, 0.017), 0.6], [colpo(560, 0.06, 0.009), 0.35]), t, 0.9 + (i === 2 ? 0.2 : 0)); posa(o, soffio(r, 0.012, 1500, 0.9, (u) => Math.exp(-u * 6)), t, 0.6); } return pari(sfuma(stanza(o, 0.22, 0.6, false), 0.2), 0.12, 0.85); }

// ── Musica ──────────────────────────────────────────────────────────────────────────────────────────────────

type Accordo = readonly number[];
/** Mezzo battito di ogni musica, in secondi, secondo la versione: da qui si suona, e da qui il montaggio sa quando cadono i colpi. «Nebbia» non ne ha. */
const PASSI = {
  ottobre: (seme: number) => 30 / (74 + (seme % 3) * 4), strada: (seme: number) => 30 / (92 + (seme % 3) * 6), lanterne: (seme: number) => 0.27 + (seme % 3) * 0.02,
  coda: (seme: number) => 30 / (80 + (seme % 3) * 4), attesa: (seme: number) => 0.3 + (seme % 3) * 0.02,
} satisfies Record<string, (seme: number) => number>;
/** Ogni quanti secondi cade un colpo; null per ciò che non ha un ritmo. */
export const battitoDi = (chiave: string, seme: number): number | null => (chiave in PASSI ? 2 * PASSI[chiave as keyof typeof PASSI](seme) : null);
/** Un tappeto: poche onde pure appena stonate tra loro, che entrano ed escono piano. */
function tappeto(o: Onda, a: Accordo, da: number, sec: number, forza: number, r: Caso): void {
  const n = Math.round(sec * CAMPIONI), k = Math.round(Math.min(sec * 0.38, 2.6) * CAMPIONI);
  for (const m of a) for (const [h, g] of [[1, 1], [2, 0.28], [3, 0.1]] as const) for (const lato of [-0.7, 0.7]) { const w = (DUEPI * nota(m) * h * (1 + (r() - 0.5) * 0.004)) / CAMPIONI, c = 2 * Math.cos(w), x = new Float32Array(n), f = r() * DUEPI; let y1 = Math.sin(f - w), y2 = Math.sin(f - 2 * w); for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; x[i] = y * (i < k ? Math.sin((i / k) * Math.PI * 0.5) ** 2 : i > n - k ? Math.sin(((n - i) / k) * Math.PI * 0.5) ** 2 : 1); } posa(o, x, da, (forza * g) / a.length, lato); }
}
/** Una frase di due battute che torna, ogni tanto con una nota diversa: è ciò che fa sembrare una musica pensata. */
function melodia(r: Caso, scala: readonly number[], passi: number): { p: number; m: number }[] { const l: { p: number; m: number }[] = []; let i = Math.floor(r() * scala.length); for (let p = 0; p < passi; p++) if (r() < (p % 4 === 0 ? 0.6 : 0.3)) { i = Math.max(0, Math.min(scala.length - 1, i + Math.round((r() - 0.5) * 4))); l.push({ p, m: scala[i]! }); } return l; }
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

/** Chitarra pizzicata: il pollice alterna i bassi, le dita rispondono. */
function ottobre(seme: number): Onda {
  const r = casuale(seme * 104_729 + 3), su = [0, 2, -2, 3][seme % 4]!, passo = PASSI.ottobre(seme), giri: Accordo[] = [[43, 50, 55, 59, 67], [42, 50, 57, 62, 66], [40, 47, 55, 59, 64], [48, 52, 55, 62, 64]], battute = 16, S = battute * 8 * passo, o = vuota(S), canto = melodia(r, PENTA.map((x) => 67 + x), 16);
  for (let b = 0; b < battute; b++) {
    const a = giri[b % 4]!, t0 = b * 8 * passo, ordine = [0, 3, 1, 2, 0, 4, 1, 3];
    for (const [i, c] of ordine.entries()) if (i === 0 || r() > 0.08) posa(o, corda(nota(a[c]! + su), 2.6, c < 2 ? 0.35 : 0.55, r), t0 + i * passo + (r() - 0.5) * 0.014, (c === 0 ? 0.5 : c === 1 ? 0.38 : 0.34) * (0.86 + r() * 0.28), (c - 2) * 0.22);
    if (b >= 4) for (const { p, m } of canto) if (Math.floor(p / 8) === b % 2 && (b < 12 || r() > 0.35)) posa(o, corda(nota(m + su), 2.4, 0.7, r), t0 + (p % 8) * passo + (r() - 0.5) * 0.012, 0.36, 0.3);
  }
  return pari(stanza(cassa(o), 0.26, 0.8), 0.13);
}
/** Accordi pieni e passo svelto, con un tamburello leggero. */
function strada(seme: number): Onda {
  const r = casuale(seme * 104_729 + 17), su = [0, -3, 2, 4][seme % 4]!, passo = PASSI.strada(seme), giri: Accordo[] = [[48, 52, 55, 60, 64], [43, 50, 55, 59, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 65]], battute = 16, S = battute * 8 * passo, o = vuota(S), canto = melodia(r, PENTA.map((x) => 72 + x), 16);
  const giu = (a: Accordo, t: number, f: number, verso: boolean): void => { const l = verso ? a : [...a].reverse().slice(0, 4); for (const [i, m] of l.entries()) posa(o, corda(nota(m + su), 1.5, 0.75, r), t + i * 0.011, f * (0.8 + r() * 0.3), (i - 2) * 0.16); };
  for (let b = 0; b < battute; b++) {
    const a = giri[b % 4]!, t0 = b * 8 * passo; for (const [i, f, v] of [[0, 0.32, true], [3, 0.2, false], [4, 0.27, true], [6, 0.24, true], [7, 0.17, false]] as const) giu(a, t0 + i * passo, f, v);
    if (b >= 2) for (let i = 0; i < 8; i++) { posa(o, sagoma(filtra(rumore(1900, r), 'alte', 5200), (u) => Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * Math.exp(-u * 5)), t0 + i * passo, i % 2 ? 0.05 : 0.09, 0.45); if (i === 0 || i === 4) posa(o, colpo(64, 0.2, 0.05), t0 + i * passo, i ? 0.32 : 0.45); }
    if (b >= 8) for (const { p, m } of canto) if (Math.floor(p / 8) === b % 2) posa(o, corda(nota(m + su), 1.8, 0.8, r), t0 + (p % 8) * passo, 0.3, -0.35);
  }
  return pari(stanza(cassa(o), 0.18, 0.74), 0.14);
}
/** Un carillon in tre tempi. */
function lanterne(seme: number): Onda {
  const r = casuale(seme * 104_729 + 29), su = [0, 3, -2, 5][seme % 4]!, passo = PASSI.lanterne(seme), giri: Accordo[] = [[62, 69, 74, 77], [58, 65, 70, 74], [60, 67, 72, 76], [57, 64, 69, 73]], battute = 16, S = battute * 6 * passo, o = vuota(S), canto = melodia(r, [0, 2, 3, 5, 7, 10, 12].map((x) => 74 + x), 12);
  for (let b = 0; b < battute; b++) { const a = giri[b % 4]!, t0 = b * 6 * passo; for (const [i, c] of [0, 1, 2, 3, 2, 1].entries()) if (r() > 0.1) posa(o, campana(nota(a[c]! + su), 1.5), t0 + i * passo + r() * 0.012, 0.2 * (0.8 + r() * 0.4), (c - 1.5) * 0.4); if (b % 8 > 1) for (const { p, m } of canto) if (Math.floor(p / 6) === b % 2) posa(o, campana(nota(m + su + 12), 1.9), t0 + (p % 6) * passo, 0.26, 0.2); }
  return pari(stanza(o, 0.36, 0.84), 0.1);
}
/** Solo tappeti lunghi, e qualche nota lontana. */
function nebbia(seme: number): Onda {
  const r = casuale(seme * 104_729 + 43), su = [0, 2, -3, 5][seme % 4]!, L = 10, giri: Accordo[] = [[50, 57, 60, 64], [46, 53, 57, 62], [53, 57, 60, 67], [48, 55, 60, 62]], S = L * 4, o = vuota(S);
  for (const [i, a] of giri.entries()) { tappeto(o, a.map((m) => m + su), i * L - 1.2, L + 2.6, 0.5, r); posa(o, colpo(nota(a[0]! - 12 + su), L * 0.9, 3.2), i * L, 0.24); for (let k = 0; k < 3; k++) if (r() > 0.25) posa(o, campana(nota(a[1 + Math.floor(r() * 3)]! + 24 + su), 3.4), i * L + 1 + r() * 8, 0.07 + r() * 0.05, r() * 1.4 - 0.7); }
  return pari(stanza(o, 0.45, 0.88), 0.11);
}
/** Chitarra, tappeto e basso: per i titoli di coda. */
function coda(seme: number): Onda {
  const r = casuale(seme * 104_729 + 59), su = [0, -2, 3, 1][seme % 4]!, passo = PASSI.coda(seme), giri: Accordo[] = [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [48, 55, 60, 64, 67], [43, 50, 59, 62, 67]], battute = 16, S = battute * 8 * passo, o = vuota(S), canto = melodia(r, PENTA.map((x) => 69 + [0, 3, 5, 7, 10, 12, 15, 17][PENTA.indexOf(x)]!), 16);
  for (let b = 0; b < battute; b++) {
    const a = giri[b % 4]!, t0 = b * 8 * passo; for (const [i, c] of [0, 2, 3, 4, 1, 3, 4, 2].entries()) posa(o, corda(nota(a[c]! + su), 2.6, 0.5, r), t0 + i * passo + (r() - 0.5) * 0.01, (c < 2 ? 0.4 : 0.3) * (0.85 + r() * 0.3), (c - 2) * 0.25);
    if (b >= 4) tappeto(o, a.slice(1, 4).map((m) => m + su), t0 - 0.3, 8 * passo + 1.2, 0.17, r); if (b >= 2) for (const i of [0, 5]) posa(o, somma([colpo(nota(a[0]! - 12 + su), 1.3, 0.4), 1], [colpo(nota(a[0]! + su), 0.6, 0.12), 0.25]), t0 + i * passo, i ? 0.2 : 0.34);
    if (b >= 6) for (const { p, m } of canto) if (Math.floor(p / 8) === b % 2) posa(o, corda(nota(m + su + (b >= 12 ? 12 : 0)), 2.6, 0.72, r), t0 + (p % 8) * passo, 0.32, 0.3);
  }
  return pari(stanza(cassa(o), 0.28, 0.82), 0.14);
}
/** Una corda bassa che insiste e un cuore sotto: per le scelte difficili. */
function attesa(seme: number): Onda {
  const r = casuale(seme * 104_729 + 71), su = [0, 1, -2, 3][seme % 4]!, passo = PASSI.attesa(seme), note = [40, 40, 47, 40, 43, 40, 47, 41], battute = 12, S = battute * 8 * passo, o = vuota(S);
  for (let b = 0; b < battute; b++) { const t0 = b * 8 * passo; for (const [i, m] of note.entries()) if (i % 2 === 0 || r() > 0.45) posa(o, corda(nota(m + su), 1.6, 0.25, r), t0 + i * passo, (i ? 0.3 : 0.45) * (0.85 + r() * 0.3), i % 2 ? 0.3 : -0.15); posa(o, colpo(50, 0.3, 0.07), t0, 0.5); posa(o, colpo(46, 0.3, 0.06), t0 + passo * 0.9, 0.34); if (b % 4 === 2) tappeto(o, [52, 58, 64].map((m) => m + su), t0, 12 * passo, 0.2, r); if (b % 4 === 3 && r() > 0.3) posa(o, campana(nota(88 + su), 2.6), t0 + passo * 5, 0.07, 0.6); }
  return pari(stanza(o, 0.34, 0.86), 0.12);
}

const u = (chiave: string, genere: GenereSuono, nome: string, spiega: string, disegno: string, fai: SuonoPronto['fai']): SuonoPronto => ({ chiave, genere, nome, spiega, disegno, fai });
export const SUONI_PRONTI: readonly SuonoPronto[] = [
  u('ottobre', 'musica', t('Ottobre'), t('Chitarra pizzicata, lenta e un po’ malinconica'), 'chitarra', ottobre), u('strada', 'musica', t('Strada di casa'), t('Accordi pieni e passo svelto'), 'strada', strada), u('lanterne', 'musica', t('Lanterne'), t('Un carillon in tre tempi'), 'lanterna', lanterne),
  u('nebbia', 'musica', t('Nebbia'), t('Note lunghe, senza ritmo'), 'nuvola', nebbia), u('coda', 'musica', t('Titoli di coda'), t('Chitarra, basso e un tappeto caldo'), 'ciak', coda), u('attesa', 'musica', t('Prima di scegliere'), t('Una corda bassa che insiste'), 'clessidra', attesa),
  u('pioggia', 'ambiente', t('Pioggia'), t('Fitta, con le gocce vicine'), 'pioggia', pioggia), u('vento', 'ambiente', t('Vento'), t('Raffiche lente'), 'foglia', vento), u('mare', 'ambiente', t('Mare'), t('Onde sulla riva'), 'onda', mare), u('grilli', 'ambiente', t('Notte d’estate'), t('Grilli lontani e vicini'), 'luna', grilli),
  u('uccellini', 'ambiente', t('Mattina nel bosco'), t('Uccellini e un po’ d’aria'), 'uccello', uccellini), u('fuoco', 'ambiente', t('Falò'), t('Il fuoco che scoppietta'), 'falo', fuoco), u('vinile', 'ambiente', t('Disco che gira'), t('Il fruscio di un vinile, da mettere sotto la musica'), 'giradischi', vinile),
  u('scatto', 'effetto', t('Scatto'), t('La fotocamera'), 'fotocamera', scatto), u('riavvolgi', 'effetto', t('Riavvolgi'), t('Il tempo che torna indietro'), 'riavvolgi', riavvolgi), u('avviso', 'effetto', t('Avviso'), t('Qualcuno se lo ricorderà'), 'farfalla', avviso), u('scelta', 'effetto', t('La scena si ferma'), t('Un colpo profondo prima di una decisione'), 'fulmine', scelta),
  u('pagina', 'effetto', t('Pagina girata'), t('Carta'), 'libro', pagina), u('matita', 'effetto', t('Matita'), t('Qualcuno scrive o disegna'), 'matita', matita), u('tocco', 'effetto', t('Tocco'), t('Un clic asciutto, per le azioni'), 'indica', tocco), u('battito', 'effetto', t('Cuore'), t('Cinque battiti'), 'cuore', battito), u('bussa', 'effetto', t('Bussano'), t('Tre colpi sulla porta'), 'porta', bussa),
];
export const suonoPronto = (chiave: string): SuonoPronto | undefined => SUONI_PRONTI.find((x) => x.chiave === chiave);
