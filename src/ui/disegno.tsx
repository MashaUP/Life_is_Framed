// I disegni della libreria come icone dell'interfaccia: stesso tratto delle scene, colore del testo.
import { useMemo, type CSSProperties, type ReactElement } from 'react';
import { disegno } from '../modelli/disegni.ts';
import { percorso } from '../disegno/percorsi.ts';
import { pennellate, cerchioMano } from '../nucleo/tratto.ts';
import type { Punto } from '../nucleo/tipi.ts';

const f = (n: number): string => n.toFixed(1);
export const inPercorso = (pezzi: readonly Punto[][]): string => pezzi.map((p) => `M${p.map((q) => `${f(q.x)} ${f(q.y)}`).join('L')}Z`).join('');

/** I disegni crescono con il corpo del testo, come tutto il resto: «lato» è la misura sullo schermo normale. */
const inRem = (lato: number): CSSProperties => ({ '--lato': `${lato / 16}rem` }) as CSSProperties;

const memoria = new Map<string, string>();
export function tracciato(chiave: string, spessore: number, seme = 7): string {
  const k = `${chiave}|${spessore}|${seme}`;
  let v = memoria.get(k);
  if (v === undefined) {
    const d = disegno(chiave);
    v = d ? d.linee.flatMap((l) => percorso(l, seme)).map((p) => inPercorso(pennellate(p.punti, { spessore, tremolio: 14, seme, chiusa: p.chiuso, punte: 0.3, varia: 0.25 }))).join('') : '';
    memoria.set(k, v);
  }
  return v;
}

export function Disegno({ chiave, lato = 24, spessore = 6, seme = 7, className }: { chiave: string; lato?: number; spessore?: number; seme?: number; className?: string }): ReactElement {
  const d = useMemo(() => tracciato(chiave, spessore, seme), [chiave, spessore, seme]);
  return <svg className={`disegno ${className ?? ''}`} style={inRem(lato)} viewBox="-4 -4 108 108" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
}

/** Cerchio di gesso intorno alla voce attiva del menu. */
export function Giro({ className = 'giro', seme = 3 }: { className?: string; seme?: number }): ReactElement {
  const d = useMemo(() => inPercorso(pennellate(cerchioMano(50, 42, 46, 38, seme, 1.12), { spessore: 3.4, tremolio: 16, seme })), [seme]);
  return <svg className={className} viewBox="0 0 100 84" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
}

/** Il marchio: la rondine che esce dall'inquadratura. */
export function Marchio({ lato = 44 }: { lato?: number }): ReactElement {
  const p = useMemo(() => {
    const l = (q: Punto[], s: number): string => inPercorso(pennellate(q, { spessore: 5.4, tremolio: 12, seme: s, punte: 0.35 }));
    return [l([{ x: 8, y: 34 }, { x: 8, y: 12 }, { x: 32, y: 11 }], 2), l([{ x: 8, y: 68 }, { x: 9, y: 91 }, { x: 33, y: 91 }], 3), l([{ x: 67, y: 91 }, { x: 91, y: 90 }, { x: 91, y: 66 }], 4)].join('');
  }, []);
  return <svg className="disegno" style={inRem(lato)} viewBox="0 0 100 100" fill="currentColor" aria-hidden="true"><path d={p} /><g transform="translate(26 6) scale(.68)"><path d={disegno('rondine')!.pieni![0]} /></g></svg>;
}
