// Legge le linee dei disegni (M L C Q Z ed E per le ellissi) e le trasforma in punti.
import { bezier, ellisse } from '../nucleo/geometria.ts';
import { casuale, rumore1 } from '../nucleo/rumore.ts';
import { cerchiVeloci, cerchioMano, spirale } from '../nucleo/tratto.ts';
import type { Punto } from '../nucleo/tipi.ts';

export interface Percorso { punti: Punto[]; chiuso: boolean }

const memoria = new Map<string, Percorso[]>();

/** Punti di una linea nel quadrato 100×100. Le forme che iniziano con @ dipendono dal seme. */
export function percorso(linea: string, seme: number): Percorso[] {
  if (linea.startsWith('@')) return speciale(linea.slice(1), seme);
  let p = memoria.get(linea);
  if (!p) { p = leggi(linea); memoria.set(linea, p); }
  return p;
}

function leggi(linea: string): Percorso[] {
  const fuori: Percorso[] = [];
  let ora: Punto[] = [], q: Punto = { x: 0, y: 0 };
  const chiudi = (chiuso: boolean): void => { if (ora.length > 1) fuori.push({ punti: ora, chiuso }); ora = []; };
  for (const m of linea.matchAll(/([MLCQEZ])([^MLCQEZ]*)/g)) {
    const n = m[2]!.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    if (m[1] === 'M') { chiudi(false); q = { x: n[0]!, y: n[1]! }; ora = [q]; } else if (m[1] === 'L') {
      for (let i = 0; i + 1 < n.length; i += 2) { const a = { x: n[i]!, y: n[i + 1]! }; ora.push({ x: (q.x + a.x) / 2, y: (q.y + a.y) / 2 }, a); q = a; }
    } else if (m[1] === 'C') {
      for (let i = 0; i + 5 < n.length; i += 6) { const a = { x: n[i + 4]!, y: n[i + 5]! }; ora.push(...bezier(q, { x: n[i]!, y: n[i + 1]! }, { x: n[i + 2]!, y: n[i + 3]! }, a, 18).slice(1)); q = a; }
    } else if (m[1] === 'Q') {
      for (let i = 0; i + 3 < n.length; i += 4) {
        const c = { x: n[i]!, y: n[i + 1]! }, a = { x: n[i + 2]!, y: n[i + 3]! }, k = 2 / 3;
        ora.push(...bezier(q, { x: q.x + (c.x - q.x) * k, y: q.y + (c.y - q.y) * k }, { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k }, a, 14).slice(1)); q = a;
      }
    } else if (m[1] === 'E') { chiudi(false); fuori.push({ punti: ellisse(n[0]!, n[1]!, n[2]!, n[3]!, Math.max(14, Math.round(n[2]! * 2)), -Math.PI / 2).slice(0, -1), chiuso: true }); } else { if (ora.length) { q = ora[0]!; ora.push({ x: q.x, y: q.y }); } chiudi(true); }
  }
  chiudi(false);
  return fuori;
}

function speciale(quale: string, seme: number): Percorso[] {
  if (quale === 'spirale') return [{ punti: spirale(50, 50, 3, 45, 4.1, seme), chiuso: false }];
  if (quale === 'cerchio') return [{ punti: cerchioMano(50, 50, 42, 42, seme, 1.1), chiuso: false }];
  if (quale === 'cerchi') return [{ punti: cerchiVeloci({ x: 24, y: 24, w: 52, h: 52 }, seme, 4), chiuso: false }];
  // groviglio: anelli che si inseguono intorno al centro
  const r = casuale(seme), p: Punto[] = [], giri = 13;
  for (let i = 0; i <= giri * 26; i++) {
    const t = i / 26, a = t * Math.PI * 2 * (0.93 + r() * 0.0006), d = 26 + rumore1(seme, t * 0.8) * 17;
    p.push({ x: 50 + rumore1(seme + 7, t * 0.55) * 15 + Math.cos(a) * d, y: 50 + rumore1(seme + 13, t * 0.6) * 15 + Math.sin(a) * d * (0.72 + 0.28 * rumore1(seme + 19, t * 0.4)) });
  }
  return [{ punti: p, chiuso: false }];
}
