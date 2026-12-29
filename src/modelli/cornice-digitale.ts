// La cornice digitale: le scene dei progetti scelti che girano da sole su uno schermo. Qui si decide che cosa passa e per quanto; lo schermo è in ui/Cornice.tsx.
import { programma } from '../esporta/sequenza.ts';
import type { Pagina, Progetto } from '../nucleo/tipi.ts';

/** Le scene dei progetti scelti, ognuna con lo stesso tempo. Chi ha più battute le divide tra loro, ma nessuna passa in meno di tre secondi. */
export function inCornice(l: readonly Progetto[], secondi: number, mescola: boolean, caso: () => number = Math.random): Pagina[] {
  const pagine = l.flatMap((p) => p.pagine.map((q): Pagina => { const { poi: _poi, ...resto } = q, battute = Math.max(1, Math.round((programma([{ ...q, durata: 1 }]).durata))); return { ...resto, durata: Math.max(battute > 1 ? 3 : 1, secondi / battute), transizione: q.transizione === 'taglio' ? 'dissolvenza' : q.transizione }; }));
  if (mescola) for (let i = pagine.length - 1; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [pagine[i], pagine[j]] = [pagine[j]!, pagine[i]!]; }
  return pagine;
}
