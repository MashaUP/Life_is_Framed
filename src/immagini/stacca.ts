// Toglie lo sfondo ai disegni importati: nero, bianco, una tinta unita oppure i finti quadretti «trasparenti» di tante immagini prese in rete.
// Solo conti sui pixel, sul dispositivo. Nel dubbio non tocca niente: meglio uno sfondo in più che un disegno bucato.
import type { Rett } from '../nucleo/tipi.ts';

export interface PixelRgba { w: number; h: number; dati: Uint8ClampedArray }
type Rgb = [number, number, number];
export type TipoSfondoImmagine = 'trasparente' | 'linee' | 'unito' | 'quadretti';

const lontano = (d: Uint8ClampedArray, i: number, c: Rgb): number => Math.hypot(d[i]! - c[0], d[i + 1]! - c[1], d[i + 2]! - c[2]);
const satura = (d: Uint8ClampedArray, i: number): number => Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!);

/** Il colore più comune in un elenco di pixel e quanti gli somigliano. */
function comune(d: Uint8ClampedArray, l: readonly number[]): { c: Rgb; simili: number[]; altri: number[] } | null {
  if (!l.length) return null; const conto = new Map<number, number>(); for (const i of l) { const k = ((d[i]! >> 4) << 8) | ((d[i + 1]! >> 4) << 4) | (d[i + 2]! >> 4); conto.set(k, (conto.get(k) ?? 0) + 1); }
  const [k] = [...conto].reduce((a, b) => (b[1] > a[1] ? b : a)); let c: Rgb = [((k >> 8) & 15) * 16 + 8, ((k >> 4) & 15) * 16 + 8, (k & 15) * 16 + 8], simili: number[] = [];
  for (let giro = 0; giro < 2; giro++) { simili = l.filter((i) => lontano(d, i, c) < 26); if (!simili.length) return null; const s: Rgb = [0, 0, 0]; for (const i of simili) { s[0] += d[i]!; s[1] += d[i + 1]!; s[2] += d[i + 2]!; } c = [s[0] / simili.length, s[1] / simili.length, s[2] / simili.length]; }
  const q = new Set(simili); return { c, simili, altri: l.filter((i) => !q.has(i)) };
}

/** Che sfondo ha l'immagine; null se non è uno sfondo che si sa togliere (una foto, per esempio). */
export function sfondoDi(p: PixelRgba): { tipo: TipoSfondoImmagine; colori: Rgb[] } | null {
  const { w, h, dati: d } = p, orlo: number[] = [], spesso = Math.max(1, Math.round(Math.min(w, h) * 0.008)); if (w < 4 || h < 4) return null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < spesso || y < spesso || x >= w - spesso || y >= h - spesso) orlo.push((y * w + x) * 4);
  let vuoti = 0; for (const i of orlo) if (d[i + 3]! < 24) vuoti++; if (vuoti > orlo.length * 0.5) return { tipo: 'trasparente', colori: [] };
  let buchi = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! < 24) buchi++; if (buchi > w * h * 0.04) return { tipo: 'trasparente', colori: [] };
  const a = comune(d, orlo); if (!a) return null; const quota = a.simili.length / orlo.length;
  if (quota > 0.84) {
    const luce = (a.c[0] + a.c[1] + a.c[2]) / 3, neutro = Math.max(...a.c) - Math.min(...a.c) < 18; if (!neutro || (luce > 42 && luce < 213)) return { tipo: 'unito', colori: [a.c] };
    // Un disegno a linee, bianco sul nero o nero sul bianco: niente colori e poche mezze tinte. La luce stessa dice quanto è pieno ogni pixel
    let tinti = 0, mezzi = 0, cose = 0; for (let i = 0; i < d.length; i += 4) { const q = lontano(d, i, a.c); if (q < 34) continue; cose++; if (satura(d, i) > 34) tinti++; const l = (d[i]! + d[i + 1]! + d[i + 2]!) / 3; if (l > 64 && l < 191) mezzi++; }
    return { tipo: cose && tinti < cose * 0.06 && mezzi < w * h * 0.15 && mezzi < cose * 0.6 ? 'linee' : 'unito', colori: [a.c] };
  }
  const b = comune(d, a.altri), chiaro = (c: Rgb): boolean => Math.max(...c) - Math.min(...c) < 16;
  return b && quota > 0.25 && b.simili.length > orlo.length * 0.18 && chiaro(a.c) && chiaro(b.c) && Math.abs(a.c[0] - b.c[0]) > 8 && Math.abs(a.c[0] - b.c[0]) < 120 && (a.simili.length + b.simili.length) / orlo.length > 0.82 ? { tipo: 'quadretti', colori: [a.c, b.c] } : null;
}

/** Il riquadro di ciò che si vede. */
function occupato(p: PixelRgba): Rett | null {
  let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1; for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.dati[(y * p.w + x) * 4 + 3]! > 14) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < x0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
/** Toglie i margini vuoti, lasciando un filo d'aria. */
function rifila(p: PixelRgba): PixelRgba | null {
  const r = occupato(p); if (!r) return null; const aria = Math.round(Math.max(r.w, r.h) * 0.015) + 1, x0 = Math.max(0, r.x - aria), y0 = Math.max(0, r.y - aria), w = Math.min(p.w, r.x + r.w + aria) - x0, h = Math.min(p.h, r.y + r.h + aria) - y0;
  if (w > p.w * 0.97 && h > p.h * 0.97) return p; const dati = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) dati.set(p.dati.subarray(((y + y0) * p.w + x0) * 4, ((y + y0) * p.w + x0 + w) * 4), y * w * 4); return { w, h, dati };
}

/** L'immagine senza sfondo e senza margini vuoti. Null se non c'è niente da togliere, o se toglierlo la rovinerebbe. */
export function togliSfondo(p: PixelRgba): (PixelRgba & { tipo: TipoSfondoImmagine }) | null {
  const s = sfondoDi(p); if (!s) return null; const { w, h } = p, n = w * h, d = new Uint8ClampedArray(p.dati);
  if (s.tipo === 'trasparente') { const r = rifila(p); return r && r !== p ? { ...r, tipo: s.tipo } : null; }
  if (s.tipo === 'linee') {
    const scuro = s.colori[0]![0] < 128; for (let i = 0; i < d.length; i += 4) { const l = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255, a = Math.max(0, Math.min(1, ((scuro ? l : 1 - l) - 0.07) / 0.82)), v = scuro ? 255 : 0; d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = Math.round(a * d[i + 3]!); }
  } else {
    // Dal bordo verso dentro: si toglie solo lo sfondo che tocca il margine, così un bianco in mezzo al disegno resta
    const [a, b] = s.colori, largo = s.tipo === 'quadretti' ? 24 : 40, scarto = (i: number): number => { const x = lontano(p.dati, i, a!); if (!b) return x; const y = lontano(p.dati, i, b), l = (p.dati[i]! + p.dati[i + 1]! + p.dati[i + 2]!) / 3, m = Math.min(a![0], b[0]), M = Math.max(a![0], b[0]); return Math.min(x, y, satura(p.dati, i) < 18 && l > m - 10 && l < M + 10 ? 4 : Infinity); };
    const via = new Uint8Array(n), pila = new Int32Array(n); let cima = 0; const metti = (k: number): void => { if (!via[k] && scarto(k * 4) < largo) { via[k] = 1; pila[cima++] = k; } };
    for (let x = 0; x < w; x++) { metti(x); metti((h - 1) * w + x); } for (let y = 0; y < h; y++) { metti(y * w); metti(y * w + w - 1); }
    const allaga = (): void => { while (cima) { const k = pila[--cima]!, x = k % w; if (x) metti(k - 1); if (x < w - 1) metti(k + 1); if (k >= w) metti(k - w); if (k < n - w) metti(k + w); } }; allaga();
    // I quadretti chiusi dentro il disegno si riconoscono: hanno tutti e due i colori, mescolati
    if (b) { const visti = new Uint8Array(via); for (let k0 = 0; k0 < n; k0++) { if (visti[k0] || scarto(k0 * 4) >= largo) continue; const isola = [k0]; visti[k0] = 1; let ca = 0, cb = 0; for (let q = 0; q < isola.length; q++) { const k = isola[q]!, x = k % w; if (lontano(p.dati, k * 4, a!) < 12) ca++; else if (lontano(p.dati, k * 4, b) < 12) cb++; for (const z of [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w < n ? k + w : -1]) if (z >= 0 && !visti[z] && scarto(z * 4) < largo) { visti[z] = 1; isola.push(z); } } if (isola.length > 40 && Math.min(ca, cb) > isola.length * 0.22) for (const k of isola) via[k] = 1; } }
    for (let k = 0; k < n; k++) {
      const i = k * 4; if (via[k]) { d[i + 3] = 0; continue; } const x = k % w, vicino = (x && via[k - 1]) || (x < w - 1 && via[k + 1]) || (k >= w && via[k - w]) || (k < n - w && via[k + w]); if (!vicino) continue;
      // Il pixel di confine è metà sfondo e metà disegno: si toglie la metà che non c'entra
      const c = b && lontano(p.dati, i, b) < lontano(p.dati, i, a!) ? b : a!, al = Math.max(0.12, Math.min(1, (lontano(p.dati, i, c) - 16) / 110)); for (let q = 0; q < 3; q++) d[i + q] = (p.dati[i + q]! - (1 - al) * c[q]!) / al; d[i + 3] = Math.round(al * p.dati[i + 3]!);
    }
  }
  let pieni = 0; for (let i = 3; i < d.length; i += 4) if (d[i]! > 40) pieni++; if (pieni < n * 0.0015 || pieni > n * 0.985) return null;
  const r = rifila({ w, h, dati: d }); return r ? { ...r, tipo: s.tipo } : null;
}
