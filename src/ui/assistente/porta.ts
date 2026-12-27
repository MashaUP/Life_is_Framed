// La porta dell'assistente: sapere se è aperto e aprirlo da qualsiasi punto dell'app. Tutto il resto si carica solo quando serve.
import { useSyncExternalStore } from 'react';
import type { Passo } from '../../ai/capisci.ts';
import { segnalaErrore } from '../avvisi.tsx';
import type { FotoLetta } from '../comuni.tsx';

let aperto = false;
const sentono = new Set<() => void>();
export const assistenteAperto = (): boolean => aperto;
export function apriAssistente(si: boolean): void { if (aperto === si) return; aperto = si; for (const f of sentono) f(); }
export const useAssistenteAperto = (): boolean => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, assistenteAperto);
/** Quante bozze ha preparato un'automazione mentre il pannello era chiuso: un pallino sul pulsante, niente di più. */
let nuove = 0;
export function novita(n: number): void { const v = n ? (aperto ? 0 : nuove + n) : 0; if (v === nuove) return; nuove = v; for (const f of sentono) f(); }
export const useNovita = (): number => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, () => nuove);
/** Le foto scelte in un'altra pagina, da portare al lavoro su più foto. */
let inViaggio: readonly FotoLetta[] = [];
export const portaAlLotto = (l: readonly FotoLetta[]): void => { inViaggio = l; };
export const ritiraDalLotto = (): readonly FotoLetta[] => { const l = inViaggio; inViaggio = []; return l; };
/** Una richiesta che parte da un pulsante dell'app: i passi si sanno già. */
export function chiediAssistente(testo: string, passi: readonly Passo[], foto: readonly FotoLetta[] = []): void { void import('./cervello.ts').then((m) => m.chiedi(testo, foto, passi)).catch((e: unknown) => segnalaErrore(e)); }
