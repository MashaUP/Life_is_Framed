// «Eliminati di recente»: ciò che si elimina resta qui trenta giorni, con tutto quello che serve per rimetterlo al suo posto.
// Sta nella tabella dei valori: l'archivio non cambia forma, e la pulizia delle foto trova citate qui quelle che servono ancora.
import { nuovoId } from '../nucleo/id.ts';
import type { Id } from '../nucleo/tipi.ts';
import { conPrefisso, prendi, scrivi, type Modifica, type NomeTabella } from './db.ts';

export const CESTINO = 'cestino-', GIORNI_CESTINO = 30;
export type GenereEliminato = 'progetto' | 'diario' | 'ricordo' | 'luogo' | 'sfida' | 'gioco' | 'copia' | 'serie' | 'libreria';
/** Un campo da riscrivere su una riga rimasta: il gioco torna nella sua serie, il ricordo al suo gioco. Se nel frattempo quel campo è stato cambiato a mano, si lascia stare. */
export interface Ritocco { t: 'giochi' | 'ricordiGioco'; id: Id; campi: Record<string, unknown>; se: Record<string, unknown> }
export interface Eliminato { id: string; genere: GenereEliminato; titolo: string; quando: number; righe: { t: NomeTabella; metti: unknown }[]; ritocchi?: Ritocco[]; foto: Id | null }
/** Che cosa eliminare: le righe da togliere (o da cambiare) adesso e quelle da rimettere se ci si ripensa. */
export interface DaButtare { genere: GenereEliminato; titolo: string; via: readonly Modifica[]; righe: readonly Modifica[]; ritocchi?: readonly Ritocco[]; foto?: Id | null }

/** Elimina e mette da parte nella stessa transazione: o succede tutto, o niente. Restituisce come rimettere. */
export async function butta(l: readonly DaButtare[]): Promise<() => Promise<void>> {
  const quando = Date.now(), messi: Eliminato[] = l.map((x) => ({ id: nuovoId('cestino'), genere: x.genere, titolo: x.titolo, quando, righe: x.righe.filter((r): r is Extract<Modifica, { metti: unknown }> => 'metti' in r).map((r) => ({ t: r.t, metti: r.metti })), ...(x.ritocchi?.length ? { ritocchi: [...x.ritocchi] } : {}), foto: x.foto ?? null }));
  await scrivi([...l.flatMap((x) => x.via), ...messi.map((v): Modifica => ({ t: 'valori', metti: { id: v.id, valore: v } }))]);
  return () => rimetti(messi.map((x) => x.id));
}

const eliminato = (v: unknown): Eliminato | null => { const x = v as Eliminato | null; return x && typeof x === 'object' && typeof x.id === 'string' && Array.isArray(x.righe) && typeof x.quando === 'number' ? x : null; };
export async function eliminati(): Promise<Eliminato[]> { return (await conPrefisso('valori', CESTINO)).flatMap((r) => { const x = eliminato(r.valore); return x ? [x] : []; }).sort((a, b) => b.quando - a.quando); }

const recente = (x: unknown): number => Number((x as { modificato?: number } | null)?.modificato) || 0;
/** Rimette le cose al loro posto. Una riga che c'è di nuovo, e più recente, non si tocca. */
export async function rimetti(ids: readonly string[]): Promise<void> {
  const m: Modifica[] = [];
  for (const id of ids) {
    const x = eliminato((await prendi('valori', id))?.valore); if (!x) continue;
    for (const r of x.righe) { const c = await prendi(r.t, (r.metti as { id: string }).id); if (!c || recente(c) <= recente(r.metti)) m.push({ t: r.t, metti: r.metti } as Modifica); }
    for (const q of x.ritocchi ?? []) { const c = (await prendi(q.t, q.id)) as Record<string, unknown> | undefined; if (c && Object.entries(q.se).every(([k, v]) => c[k] === v)) m.push({ t: q.t, metti: { ...c, ...q.campi } } as unknown as Modifica); }
    m.push({ t: 'valori', togli: id });
  }
  await scrivi(m);
}
/** Butta davvero, subito: tutto o solo le voci date. */
export async function svuotaCestino(ids?: readonly string[]): Promise<number> { const l = ids ?? (await eliminati()).map((x) => x.id); await scrivi(l.map((id): Modifica => ({ t: 'valori', togli: id }))); return l.length; }
/** Dopo trenta giorni le cose se ne vanno da sole. */
export async function sfoltisciCestino(ora = Date.now()): Promise<number> { const l = (await eliminati()).filter((x) => ora - x.quando > GIORNI_CESTINO * 86_400_000); return l.length ? svuotaCestino(l.map((x) => x.id)) : 0; }
export const giorniRimasti = (x: Eliminato, ora = Date.now()): number => Math.max(1, Math.ceil(GIORNI_CESTINO - (ora - x.quando) / 86_400_000));
