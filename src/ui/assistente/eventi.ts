// Il campanello delle automazioni: chi importa, crea o finisce qualcosa lo dice qui. Se nessuna automazione accesa aspetta quell'evento, non si carica e non si fa niente.
import type { Evento } from '../../ai/automazioni.ts';
import { leggiValore } from '../../dati/db.ts';
import type { FotoScelta } from '../../modelli/pagine.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { annota } from '../../servizi/diagnostica.ts';
import { preferenze } from '../usa.ts';

export const CASSETTO = 'automazioni';
export interface Fatto { evento: Evento; foto: readonly FotoScelta[]; progettoId: Id | null; giocoId: Id | null }
/** Mentre lavora un'automazione, ciò che crea non ne fa partire altre. */
let zitto = 0;
export async function inSilenzio<T>(f: () => Promise<T>): Promise<T> { zitto++; try { return await f(); } finally { zitto--; } }

export function segnala(evento: Evento, x: Partial<Omit<Fatto, 'evento'>> = {}): void {
  if (zitto || !preferenze().assistente.acceso) return;
  void leggiValore<{ elenco?: { evento?: string; accesa?: boolean }[] } | null>(CASSETTO, null).then(async (v) => { if (!Array.isArray(v?.elenco) || !v.elenco.some((a) => a?.accesa === true && a.evento === evento)) return; const { arriva } = await import('./flussi.ts'); arriva({ evento, foto: [], progettoId: null, giocoId: null, ...x }); }).catch((e: unknown) => annota(e));
}
/** La prima apertura della giornata: si conta sul calendario di chi usa l'app. */
export async function nuovoGiorno(): Promise<void> { const g = new Date().toDateString(), { scriviValore } = await import('../../dati/db.ts'); if ((await leggiValore('ultimo-giorno', '')) === g) return; await scriviValore('ultimo-giorno', g); segnala('giorno'); }
