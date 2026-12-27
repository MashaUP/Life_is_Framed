// L'elenco di ciò che l'assistente ha fatto, da leggere senza caricare l'assistente.
import { useEffect, useState } from 'react';
import { ascolta, leggiValore } from '../../dati/db.ts';

export interface VoceStoria { id: string; quando: number; richiesta: string; motore: string; modello: string; passi: string[]; esito: 'fatto' | 'annullato' | 'scartato' | 'errore' | 'risposta'; errore: string; dove: string }
export const STORIA = 'assistente-storia';
export const voci = (l: unknown): VoceStoria[] => (Array.isArray(l) ? (l as VoceStoria[]) : []);
export const leggiStoria = async (): Promise<VoceStoria[]> => voci(await leggiValore<unknown>(STORIA, []));
export function useAssistenteStoria(): VoceStoria[] | undefined { const [v, set] = useState<VoceStoria[]>(); useEffect(() => { let vivo = true; const f = (): void => { void leggiStoria().then((x) => { if (vivo) set(x); }).catch(() => {}); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []); return v; }
