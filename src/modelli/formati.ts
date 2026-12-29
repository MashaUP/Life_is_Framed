// La stessa scena in più formati: la foto si ritaglia tenendo il soggetto al centro, e ciò che le sta sopra la segue.
import { daFoto } from '../disegno/foto.ts';
import { riquadroDi } from '../nucleo/geometria.ts';
import { applica } from '../nucleo/matrice.ts';
import type { Pagina, Punto } from '../nucleo/tipi.ts';
import { fotoPrincipale, soggetti } from './operazioni.ts';
import { cambiaFormato } from './pagine.ts';

/** I formati che si possono fare insieme, con ciò a cui servono. */
export const FORMATI_INSIEME: readonly { v: string; nome: string; rapporto: number }[] = [
  { v: '4:5', nome: 'Verticale 4:5', rapporto: 4 / 5 }, { v: '9:16', nome: 'Storie 9:16', rapporto: 9 / 16 }, { v: '16:9', nome: 'Largo 16:9', rapporto: 16 / 9 }, { v: '1:1', nome: 'Quadrato', rapporto: 1 }, { v: '3:2', nome: 'Foto 3:2', rapporto: 3 / 2 }, { v: '2:3', nome: 'Foto in piedi 2:3', rapporto: 2 / 3 },
];
/** Come si chiama il formato nel nome del file: i due punti lì non si possono usare. */
export const nelNome = (v: string): string => v.replace(':', 'x');

/** Il centro dei soggetti nella foto com'è girata, da 0 a 1. Senza soggetti si resta dove si era inquadrato. */
export function centroSoggetti(p: Pagina): Punto | null {
  const f = fotoPrincipale(p); if (!f) return null; const l = soggetti(p).filter((s) => s.foto === f.id && s.riquadro); if (!l.length) return null;
  const m = daFoto({ ...f, w: 1, h: 1, ritaglio: { x: 0, y: 0, w: 1, h: 1 } }), r = riquadroDi(l.flatMap((s) => { const q = s.riquadro!; return [[q.x, q.y], [q.x + q.w, q.y], [q.x + q.w, q.y + q.h], [q.x, q.y + q.h]].map(([x, y]) => { const a = applica(m, { x: x!, y: y! }); return { x: a.x + 0.5, y: a.y + 0.5 }; }); }));
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}
export function nelFormato(p: Pagina, v: string): Pagina {
  const f = FORMATI_INSIEME.find((x) => x.v === v); if (!f || Math.abs(p.w / p.h - f.rapporto) < 0.01) return p;
  return cambiaFormato(p, f.rapporto, 'riempi', centroSoggetti(p) ?? undefined);
}
