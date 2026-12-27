// Ciò che i motori di riconoscimento si scambiano con l'app: dati semplici, che passano anche da un filo all'altro.
import type { Maschera } from '../maschere/maschera.ts';
import type { Rett } from '../nucleo/tipi.ts';

/** «chiave» rimanda a una voce di cose.ts. */
export interface Visto { chiave: string; punti: number; riquadro: Rett; /** Come la vede la rete: serve a ritrovare i nomi corretti. Le persone non ce l'hanno. */ firma?: Int8Array }
export interface Risultato { trovati: Visto[]; /** Il soggetto principale già ritagliato, se ce n'è uno. */ principale: { maschera: Maschera; riquadro: Rett; firma?: Int8Array } | null; /** Che posto sembra la foto intera. */ luogo: { chiave: string; punti: number } | null }
/** Chi interrompe un lavoro non ha bisogno di un messaggio d'errore. */
export class Interrotto extends Error { constructor() { super('Interrotto'); this.name = 'Interrotto'; } }
