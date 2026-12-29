// «Il tuo tratto»: da tre linee disegnate a mano si ricava quanto trema chi disegna e quanto sono morbide le sue curve, negli stessi numeri che usano contorni e frecce.
import { limita } from '../nucleo/geometria.ts';
import type { Punto, Tema } from '../nucleo/tipi.ts';

export interface Tratto { /** 0–100, come «Incertezza» di un contorno. */ tremolio: number; /** 0–100, come «Morbidezza». */ leviga: number }

/** Una linea con i punti alla stessa distanza, qualunque sia la velocità del dito. */
export function aPassi(l: readonly Punto[], passo: number): Punto[] {
  if (l.length < 2) return [...l]; const r: Punto[] = [l[0]!]; let resto = passo;
  for (let i = 1; i < l.length; i++) {
    let a = l[i - 1]!; const b = l[i]!; let d = Math.hypot(b.x - a.x, b.y - a.y);
    while (d >= resto) { const k = resto / d; a = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; r.push(a); d = Math.hypot(b.x - a.x, b.y - a.y); resto = passo; }
    resto -= d;
  }
  return r;
}
/** Media mobile su «quanti» punti per lato: toglie il tremolio e lascia la forma. */
const liscia = (l: readonly Punto[], quanti: number): Punto[] => l.map((_, i) => { const n = Math.min(quanti, i, l.length - 1 - i); let x = 0, y = 0; for (let j = i - n; j <= i + n; j++) { x += l[j]!.x; y += l[j]!.y; } return { x: x / (2 * n + 1), y: y / (2 * n + 1) }; });
const scarto = (a: readonly Punto[], b: readonly Punto[]): number => Math.sqrt(a.reduce((s, p, i) => s + (p.x - b[i]!.x) ** 2 + (p.y - b[i]!.y) ** 2, 0) / Math.max(1, a.length));

/** «larga» è la larghezza del foglio su cui si è disegnato: i conti si fanno come se fosse una pagina larga 1000. Null se le linee sono troppo corte per dire qualcosa. */
export function misuraTratto(linee: readonly (readonly Punto[])[], larga: number): Tratto | null {
  const k = 1000 / Math.max(1, larga), buone = linee.map((l) => aPassi(l.map((p) => ({ x: p.x * k, y: p.y * k })), 8)).filter((l) => l.length >= 30); if (!buone.length) return null;
  // Tremolio: quanto la mano si scosta dalla sua stessa linea, lisciata su una settantina di punti pagina. Morbidezza: quanto quella linea ondeggia rispetto a una curva ampia
  const fini = buone.map((l) => scarto(l, liscia(l, 4))), onde = buone.map((l) => { const m = liscia(l, 4); return scarto(m, liscia(m, 14)); }), media = (l: readonly number[]): number => l.reduce((s, x) => s + x, 0) / l.length;
  return { tremolio: Math.round(limita(media(fini) * 34, 2, 90)), leviga: Math.round(limita(72 - media(onde) * 9, 8, 72)) };
}
/** Il tema con la propria mano: chi ha scelto un tema «pulito» (senza incertezza) lo tiene pulito. */
export const conTratto = (t: Tema, x: Tratto | null): Tema => (!x || !t.contorno.tremolio ? t : { ...t, contorno: { ...t.contorno, tremolio: x.tremolio, leviga: x.leviga }, freccia: { ...t.freccia, tremolio: x.tremolio } });
