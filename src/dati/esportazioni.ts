// Che cosa si è esportato, e quando. Si tiene la scheda, non il file: quello è già dove lo si è salvato. Resta su questo dispositivo.
import type { Id, ProfiloEsportazione } from '../nucleo/tipi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { aggiornaValore, leggiValore } from './db.ts';

export interface Esportata { id: Id; progettoId: Id; titolo: string; nome: string; /** Che cosa si era scelto: immagine, PDF, video… */ cosa: string; w: number; h: number; byte: number; quando: number; /** Dove è finito, in parole. Vuoto se è stato condiviso. */ dove: string; /** Il formato usato, per rifarla uguale. */ prof: ProfiloEsportazione | null }
export const ESPORTAZIONI = 'esportazioni';
const QUANTE = 100;
const valide = (v: unknown): Esportata[] => { const l = (v as { elenco?: unknown } | null | undefined)?.elenco; return (Array.isArray(l) ? l : []).filter((x): x is Esportata => !!x && typeof x === 'object' && typeof (x as Esportata).id === 'string' && typeof (x as Esportata).progettoId === 'string' && typeof (x as Esportata).nome === 'string'); };
export const leggiEsportazioni = async (): Promise<Esportata[]> => valide(await leggiValore<unknown>(ESPORTAZIONI, null));
export const segnaEsportazione = (x: Omit<Esportata, 'id' | 'quando'>): Promise<void> => aggiornaValore(ESPORTAZIONI, (v) => ({ schema: 1, elenco: [{ ...x, id: nuovoId(), quando: Date.now() }, ...valide(v)].slice(0, QUANTE) }));
export const togliEsportazioni = (ids: readonly Id[] | null): Promise<void> => aggiornaValore(ESPORTAZIONI, (v) => ({ schema: 1, elenco: ids ? valide(v).filter((x) => !ids.includes(x.id)) : [] }));
