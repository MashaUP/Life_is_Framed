// Ciò che la persona ha davanti: l'editor aperto e le cose scelte negli elenchi. Serve a chi sta fuori da quelle schermate, come l'assistente.
// Solo riferimenti: questo file non carica l'editor, così il resto dell'app resta leggero.
import { useSyncExternalStore } from 'react';
import type { Id } from '../nucleo/tipi.ts';
import type { Editore } from './editor/stato.ts';
import { impostaGuardia, vai } from './percorso.ts';

let editore: Editore | null = null;
const sentono = new Set<() => void>();
export const editoreAperto = (): Editore | null => editore;
export function apriEditore(e: Editore | null): void { if (editore === e) return; editore = e; for (const f of sentono) f(); }
export const quandoCambiaEditore = (f: () => void): (() => void) => { sentono.add(f); return () => { sentono.delete(f); }; };
export const useEditoreAperto = (): Editore | null => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, editoreAperto);
/** Da fare prima di eliminare un progetto: se è aperto si finisce di salvarlo, lo si chiude e si va altrove. Chiudendolo dopo, il salvataggio di uscita lo riscriverebbe. */
export async function lasciaEditore(id: Id, dove: string): Promise<void> { const e = editore; if (e?.stato.progetto.id !== id) return; await e.salva(); e.chiuso = true; impostaGuardia(null); vai(dove); }

/** Le schede scelte con «Seleziona»: di che tipo sono lo dice il loro identificativo. */
let scelte: readonly string[] = [];
export const cosaScelta = (): readonly string[] => scelte;
export const segnaScelte = (l: readonly string[]): void => { scelte = l; };
