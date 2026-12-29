// Un controller vero: il browser ne legge i tasti, qui diventano nomi uguali per tutte le marche. Si guarda solo se ce n'è uno collegato.
import { useEffect, useState } from 'react';
import type { Glifo } from '../nucleo/tipi.ts';
import { useStabile } from './usa.ts';

/** I quattro tasti a destra si chiamano come i punti cardinali, perché le lettere cambiano da una marca all'altra. */
export type TastoPad = 'sud' | 'est' | 'ovest' | 'nord' | 'l1' | 'r1' | 'l2' | 'r2' | 'select' | 'start' | 'su' | 'giu' | 'sx' | 'dx';
export type Marca = 'xbox' | 'playstation' | 'nintendo';
/** L'ordine «standard» dei browser. */
const TASTI: readonly (TastoPad | null)[] = ['sud', 'est', 'ovest', 'nord', 'l1', 'r1', 'l2', 'r2', 'select', 'start', null, null, 'su', 'giu', 'sx', 'dx'];
export const marcaDi = (id: string): Marca => (/nintendo|joy-?con|pro controller|057e/i.test(id) ? 'nintendo' : /playstation|dualsense|dualshock|sony|054c/i.test(id) ? 'playstation' : 'xbox');

/** Dove sta sul controller il tasto disegnato in una scena. Le lettere A, B, X e Y sono scambiate tra Xbox e Nintendo. */
export function tastoDi(g: Glifo, m: Marca): TastoPad | null {
  if (g.genere === 'forma') return ({ croce: 'sud', cerchio: 'est', quadrato: 'ovest', triangolo: 'nord' } as Record<string, TastoPad>)[g.valore] ?? null;
  if (g.genere === 'freccia') return ({ su: 'su', giu: 'giu', sinistra: 'sx', destra: 'dx' } as Record<string, TastoPad>)[g.valore] ?? null;
  if (g.genere !== 'lettera') return null;
  return ({ ...(m === 'nintendo' ? { A: 'est', B: 'sud', X: 'nord', Y: 'ovest' } : { A: 'sud', B: 'est', X: 'ovest', Y: 'nord' }), L: 'l1', LB: 'l1', LT: 'l2', R: 'r1', RB: 'r1', RT: 'r2' } as Record<string, TastoPad>)[g.valore] ?? null;
}
const FORME = { A: 'croce', B: 'cerchio', X: 'quadrato', Y: 'triangolo' } as const, LETTERE: Record<string, string> = { croce: 'A', cerchio: 'B', quadrato: 'X', triangolo: 'Y' };
/** Lo stesso tasto con il segno che c'è davvero sul controller in mano: su un PlayStation la «A» diventa la croce, e viceversa. */
export function vestito(g: Glifo, m: Marca): Glifo {
  if (m === 'playstation' && g.genere === 'lettera' && g.valore in FORME) return { genere: 'forma', valore: FORME[g.valore as keyof typeof FORME] };
  if (m !== 'playstation' && g.genere === 'forma' && LETTERE[g.valore]) return { genere: 'lettera', valore: m === 'nintendo' ? { A: 'B', B: 'A', X: 'Y', Y: 'X' }[LETTERE[g.valore]!]! : LETTERE[g.valore]! };
  return g;
}

/** Quali tasti sono giù adesso: i pulsanti, e la levetta sinistra che vale come le frecce. */
export function premutiIn(p: Pick<Gamepad, 'buttons' | 'axes'>): Set<TastoPad> {
  const s = new Set<TastoPad>(); p.buttons.forEach((b, i) => { const t = TASTI[i]; if (t && (b.pressed || b.value > 0.5)) s.add(t); });
  const [x = 0, y = 0] = p.axes; if (x < -0.6) s.add('sx'); if (x > 0.6) s.add('dx'); if (y < -0.6) s.add('su'); if (y > 0.6) s.add('giu'); return s;
}
const FRECCE: ReadonlySet<TastoPad> = new Set<TastoPad>(['su', 'giu', 'sx', 'dx']), PRIMA = 420, DOPO = 170;
/** «premi» riceve ogni tasto quando scende; le frecce tenute giù si ripetono. Restituisce la marca del controller in uso, o null. */
export function useController(premi: (t: TastoPad, m: Marca) => void): Marca | null {
  const [marca, set] = useState<Marca | null>(null), va = useStabile(premi);
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    let id = 0, vivo = true; const giu = new Map<TastoPad, number>();
    const primo = (): Gamepad | null => [...navigator.getGamepads()].find((p) => p?.connected) ?? null;
    const giro = (t: number): void => {
      if (!vivo) return; const p = primo(); if (!p) { giu.clear(); id = 0; set(null); return; } const m = marcaDi(p.id); set((q) => (q === m ? q : m)); const ora = premutiIn(p);
      for (const k of [...giu.keys()]) if (!ora.has(k)) giu.delete(k);
      for (const k of ora) { const quando = giu.get(k); if (quando === undefined) { giu.set(k, t + PRIMA); va(k, m); } else if (FRECCE.has(k) && t >= quando) { giu.set(k, t + DOPO); va(k, m); } }
      id = requestAnimationFrame(giro);
    };
    const comincia = (): void => { if (!id && primo()) { // i tasti già giù all'inizio non contano: di solito è quello che ha aperto la schermata
      for (const k of premutiIn(primo()!)) giu.set(k, Infinity); id = requestAnimationFrame(giro); } };
    comincia(); addEventListener('gamepadconnected', comincia); return () => { vivo = false; cancelAnimationFrame(id); removeEventListener('gamepadconnected', comincia); };
  }, [va]);
  return marca;
}
