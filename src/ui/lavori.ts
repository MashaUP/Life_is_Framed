// Le esportazioni in corso: un video si prepara e intanto si lavora ad altro. Qui sta solo l'elenco; chi le fa davvero (src/ui/editor/produci.ts) si carica con l'editor.
import { useSyncExternalStore } from 'react';

export interface FileFatto { blob: Blob; nome: string; dove: string; w?: number; h?: number; ridotta?: boolean; mancano: number }
export interface Lavoro { id: number; titolo: string; che: string; fatto: number; tot: number; /** Registra in tempo reale: l'app deve restare davanti. */ dalVivo: boolean; /** La finestra che l'ha avviata è chiusa: l'avanzamento si vede in una riga. */ inFondo: boolean; ferma: () => void }
let elenco: readonly Lavoro[] = [], conta = 0;
const sentono = new Set<() => void>(), emetti = (): void => { for (const f of sentono) f(); };
export const useLavori = (): readonly Lavoro[] => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, () => elenco);
export const inLavoro = (): readonly Lavoro[] => elenco;
export function apriLavoro(x: Omit<Lavoro, 'id'>): number { const id = ++conta; elenco = [...elenco, { ...x, id }]; emetti(); return id; }
export function segnaLavoro(id: number, x: Partial<Lavoro>): void { elenco = elenco.map((l) => (l.id === id ? { ...l, ...x } : l)); emetti(); }
export function chiudiLavoro(id: number): void { elenco = elenco.filter((l) => l.id !== id); emetti(); }
