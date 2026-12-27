// Dalla maschera alle linee: marching squares sul campo di distanza. Le linee seguono la sagoma vera,
// e se il soggetto è tagliato dal bordo della foto restano aperte invece di correre lungo la cornice.
import { ammorbidisci, area, lunghezza, semplificaAnello } from '../nucleo/geometria.ts';
import type { Punto } from '../nucleo/tipi.ts';
import { campoDistanza } from './distanza.ts';
import { ridimensiona, riempiPoligono, sfocaCampo, vuota, type Maschera } from './maschera.ts';

export interface Linea { punti: Punto[]; chiusa: boolean; /** Area racchiusa, con segno: i buchi interni sono di segno opposto. */ area: number }

// Per ogni caso dei quattro angoli: coppie lato di partenza → lato di arrivo, con l'interno sempre dalla stessa parte. Lati: 0 sopra, 1 destra, 2 sotto, 3 sinistra.
const CASI: readonly (readonly number[])[] = [
  [], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], [],
];

/** Linee di livello di un campo. «Dentro» è dove il valore è minore del livello. */
export function lineeDiLivello(c: Float32Array, w: number, h: number, livello: number): { punti: Punto[]; chiusa: boolean }[] {
  const dopo = new Int32Array(w * h * 2).fill(-1), arrivo = new Uint8Array(w * h * 2);
  // Lato orizzontale (x,y)-(x+1,y): 2·i; lato verticale (x,y)-(x,y+1): 2·i+1.
  const inizi: number[] = [];
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const caso = (c[i]! < livello ? 1 : 0) | (c[i + 1]! < livello ? 2 : 0) | (c[i + w + 1]! < livello ? 4 : 0) | (c[i + w]! < livello ? 8 : 0);
      const s = CASI[caso]!;
      for (let k = 0; k < s.length; k += 2) {
        const da = lato(s[k]!, i, w), a = lato(s[k + 1]!, i, w);
        dopo[da] = a; arrivo[a] = 1; inizi.push(da);
      }
    }
  }
  const punto = (e: number): Punto => {
    const i = e >> 1, x = i % w, y = (i - x) / w, a = c[i]!, b = e & 1 ? c[i + w]! : c[i + 1]!, t = a === b ? 0.5 : (livello - a) / (b - a);
    return e & 1 ? { x, y: y + t } : { x: x + t, y };
  };
  const fuori: { punti: Punto[]; chiusa: boolean }[] = [];
  const segui = (da: number): void => {
    const punti: Punto[] = [];
    let e = da, chiusa = false;
    while (e !== -1) {
      punti.push(punto(e));
      const n = dopo[e]!;
      dopo[e] = -1;
      if (n === da) { chiusa = true; break; }
      e = n;
    }
    if (punti.length > 2) fuori.push({ punti, chiusa });
  };
  for (const e of inizi) if (!arrivo[e] && dopo[e] !== -1) segui(e); // prima quelle aperte, dal loro vero inizio
  for (const e of inizi) if (dopo[e] !== -1) segui(e);
  return fuori;
}

function lato(quale: number, i: number, w: number): number {
  return quale === 0 ? 2 * i : quale === 1 ? 2 * (i + 1) + 1 : quale === 2 ? 2 * (i + w) : 2 * i + 1;
}

export interface OpzioniContorno {
  /** Distanza dalla sagoma, in frazioni del lato lungo della foto. */
  distanza?: number;
  /** 0–100. */
  leviga?: number;
  soloEsterno?: boolean;
  /** Risoluzione di calcolo. */
  lato?: number;
}

/** Contorni della sagoma in coordinate normalizzate sulla foto (0–1). */
export function contorniDi(m: Maschera, o: OpzioniContorno = {}): Linea[] {
  const k = Math.min(1, (o.lato ?? 1024) / Math.max(m.w, m.h)), w = Math.max(2, Math.round(m.w * k)), h = Math.max(2, Math.round(m.h * k));
  const p = ridimensiona(m, w, h), lungo = Math.max(w, h), lev = (o.leviga ?? 30) / 100;
  const campo = sfocaCampo(campoDistanza(p), w, h, Math.round(lev * lev * 7 + lev * 1.6));
  // Un campo tutto «dentro» o tutto «fuori» non ha bordi.
  const linee = lineeDiLivello(campo, w, h, (o.distanza ?? 0) * lungo).map((l): Linea => {
    const punti = ammorbidisci(l.punti, 1 + lev * 3, l.chiusa).map((q) => ({ x: (q.x + 0.5) / w, y: (q.y + 0.5) / h }));
    return { punti, chiusa: l.chiusa, area: l.chiusa ? area(punti) : 0 };
  });
  const max = Math.max(0, ...linee.map((l) => Math.abs(l.area)));
  // Il verso dell'anello più grande è quello esterno; gli altri con lo stesso verso sono isole, quelli contrari sono buchi.
  const esterno = Math.sign(linee.find((l) => Math.abs(l.area) === max)?.area ?? 1);
  return linee.filter((l) => {
    if (!l.chiusa) return lunghezza(l.punti) > 0.02;
    if (Math.abs(l.area) < Math.max(0.00004, max * 0.004)) return false;
    return !(o.soloEsterno && Math.sign(l.area) !== esterno);
  });
}

// ── Modifica per punti ──────────────────────────────────────────────────────────────────────────────────────

export interface Anello { punti: Punto[]; buco: boolean }

/** Trasforma la maschera in poligoni con pochi punti trascinabili (coordinate normalizzate). */
export function inPunti(m: Maschera, dettaglio = 50): Anello[] {
  const B = 5, w = m.w + 2 * B, h = m.h + 2 * B, campo = new Float32Array(w * h).fill(127.5); // aria intorno: qui servono anelli chiusi anche sul bordo della foto
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) campo[(y + B) * w + x + B] = 127.5 - m.dati[y * m.w + x]!;
  const anelli = lineeDiLivello(sfocaCampo(campo, w, h, 1), w, h, 0).filter((l) => l.chiusa).map((l) => ({ punti: l.punti, area: area(l.punti) }));
  const max = Math.max(0, ...anelli.map((a) => Math.abs(a.area))), verso = Math.sign(anelli.find((a) => Math.abs(a.area) === max)?.area ?? 1);
  const dentro = (v: number): number => Math.max(0, Math.min(1, v));
  return anelli.filter((a) => Math.abs(a.area) > max * 0.003)
    .map((a) => {
      const toll = 0.5 + ((100 - dettaglio) / 100) * Math.sqrt(Math.abs(a.area)) * 0.013;
      return { buco: Math.sign(a.area) !== verso, punti: semplificaAnello(a.punti, toll).map((p) => ({ x: dentro((p.x - B + 0.5) / m.w), y: dentro((p.y - B + 0.5) / m.h) })) };
    })
    .filter((a) => a.punti.length >= 3);
}

/** Il contrario di inPunti: dai poligoni alla maschera. */
export function daPunti(anelli: readonly Anello[], w: number, h: number): Maschera {
  const m = vuota(w, h), px = (a: Anello): Punto[] => a.punti.map((p) => ({ x: p.x * w, y: p.y * h }));
  for (const a of anelli) if (!a.buco) riempiPoligono(m, px(a), true);
  for (const a of anelli) if (a.buco) riempiPoligono(m, px(a), false);
  return m;
}
