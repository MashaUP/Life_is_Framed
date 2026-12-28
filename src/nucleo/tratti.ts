// Riempire una sagoma a tratti: linee inclinate, irregolari, che si fermano poco prima del bordo. Solo geometria.
import { limita } from './geometria.ts';
import { casuale, rumore1 } from './rumore.ts';
import type { Punto, Rett, Tratti } from './tipi.ts';

const cifra = (v: unknown, min: number, max: number, base: number): number => (typeof v === 'number' && Number.isFinite(v) ? limita(v, min, max) : base);
export const trattiBase = (x: Partial<Tratti> = {}): Tratti => ({ tipo: 'linee', angolo: 52, fitto: 60, spessore: 3.5, opacita: 0.95, ...x });
/** Un riempimento salvato, rimesso in ordine: valori mancanti o assurdi tornano quelli di partenza. */
export function trattiValidi(x: unknown): Tratti | null {
  if (typeof x !== 'object' || x === null) return null; const o = x as Record<string, unknown>, b = trattiBase();
  return { tipo: o['tipo'] === 'zigzag' || o['tipo'] === 'gesso' ? o['tipo'] : 'linee', angolo: cifra(o['angolo'], 0, 180, b.angolo), fitto: cifra(o['fitto'], 0, 100, b.fitto), spessore: cifra(o['spessore'], 0.5, 40, b.spessore), opacita: cifra(o['opacita'], 0, 1, b.opacita) };
}

/** Le linee che riempiono una sagoma, nell'ordine in cui le farebbe una mano. «dentro» dice se un punto sta nella sagoma, «box» dove cercarla, «margine» quanto stare lontani dal bordo. */
export function tratteggia(dentro: (x: number, y: number) => boolean, box: Rett, t: Tratti, margine: number, seme: number): Punto[][] {
  const a = (t.angolo * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a), nx = -dy, ny = dx, r = casuale(seme), lato = Math.sqrt(box.w * box.h); if (!(lato > 1)) return [];
  const passo = Math.max(t.spessore * 1.25, lato * (0.095 - 0.078 * (t.fitto / 100))), angoli = [[box.x, box.y], [box.x + box.w, box.y], [box.x + box.w, box.y + box.h], [box.x, box.y + box.h]] as const, us = angoli.map(([x, y]) => x * dx + y * dy), vs = angoli.map(([x, y]) => x * nx + y * ny), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), salto = Math.max(0.8, lato / 420);
  const righe: { v: number; pezzi: [number, number][] }[] = [];
  for (let v = v0 + passo * (0.3 + r() * 0.4), n = 0; v < v1 && n < 900; v += passo * (0.8 + r() * 0.4), n++) {
    const pezzi: [number, number][] = []; let da = NaN; const chiudi = (u: number): void => { const l = u - da, m = margine + l * 0.05 * r(), m2 = margine + l * 0.05 * r(); if (l - m - m2 > passo * 0.45) pezzi.push([da + m, u - m2]); da = NaN; };
    for (let u = u0; u <= u1 + salto; u += salto) { const si = u <= u1 && dentro(u * dx + v * nx, u * dy + v * ny); if (si && Number.isNaN(da)) da = u; else if (!si && !Number.isNaN(da)) chiudi(u); }
    if (pezzi.length) righe.push({ v, pezzi });
  }
  const punto = (u: number, v: number): Punto => ({ x: u * dx + v * nx, y: u * dy + v * ny });
  if (t.tipo === 'zigzag') return zigzag(righe, passo, seme, punto);
  const fuori: Punto[][] = [];
  for (const [k, { v, pezzi }] of righe.entries()) for (const [ua, ub] of pezzi) {
    // Ogni tanto la mano si stacca a metà, e le linee lunghe non sono mai due righe perfette
    const l = ub - ua, spezza = l > passo * 7 && r() < 0.24, tagli: [number, number][] = spezza ? [[ua, ua + l * (0.3 + r() * 0.35)], [0, ub]] : [[ua, ub]]; if (spezza) tagli[1]![0] = tagli[0]![1] + passo * (0.35 + r() * 0.6);
    for (const [a0, b0] of tagli) { const d = b0 - a0; if (d < passo * 0.4) continue; const piega = d * 0.012 * (r() - 0.5) * 2, storta = passo * 0.34 * (r() - 0.5), n = Math.max(3, Math.min(14, Math.round(d / 26))), p: Punto[] = []; for (let i = 0; i <= n; i++) { const s = i / n; p.push(punto(a0 + d * s, v + storta * (s - 0.5) * 2 + piega * 4 * s * (1 - s) + rumore1(seme + k * 7, s * 3) * passo * 0.05)); } fuori.push(k % 2 ? p.reverse() : p); }
  }
  return fuori;
}

/** Un segno solo che va avanti e indietro finché c'è posto, poi ricomincia. */
function zigzag(righe: readonly { v: number; pezzi: [number, number][] }[], passo: number, seme: number, punto: (u: number, v: number) => Punto): Punto[][] {
  const r = casuale(seme + 3), fuori: Punto[][] = []; let vivi: { p: Punto[]; a: number; b: number; destra: boolean; resta: number }[] = [];
  for (const { v, pezzi } of righe) {
    const nuovi: typeof vivi = [];
    for (const [a, b] of pezzi) {
      const i = vivi.findIndex((s) => Math.min(s.b, b) - Math.max(s.a, a) > Math.min(s.b - s.a, b - a) * 0.35), s = i >= 0 ? vivi.splice(i, 1)[0]! : null, manca = (b - a) * 0.07 * r();
      if (!s || s.resta <= 0) { if (s) fuori.push(s.p); const destra = r() > 0.5; nuovi.push({ p: destra ? [punto(a, v - passo * 0.3), punto((a + b) / 2, v - passo * 0.05), punto(b, v)] : [punto(b, v - passo * 0.3), punto((a + b) / 2, v - passo * 0.05), punto(a, v)], a, b, destra: !destra, resta: 9 + Math.floor(r() * 12) }); continue; }
      const da = s.destra ? a : b, fino = s.destra ? b - manca : a + manca, m = (da + fino) / 2; s.p.push(punto(da + (fino - da) * 0.04, v - passo * 0.28), punto(m, v - passo * (0.12 + r() * 0.16)), punto(fino, v)); nuovi.push({ ...s, a, b, destra: !s.destra, resta: s.resta - 1 });
    }
    for (const s of vivi) fuori.push(s.p); vivi = nuovi;
  }
  for (const s of vivi) fuori.push(s.p); return fuori.filter((p) => p.length > 1);
}
