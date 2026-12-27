// La lezione in corso. Sta fuori da React perché passa da una pagina all'altra.
import { useSyncExternalStore } from 'react';
import type { Id } from '../../nucleo/tipi.ts';
import { cambiaPreferenze, preferenze } from '../usa.ts';

export interface Corso { chiave: string; passo: number; /** Il progetto di prova creato apposta: alla fine si può buttare. */ prova: Id | null }
let corso: Corso | null = null; const sentono = new Set<() => void>();
const su = (c: Corso | null): void => { corso = c; for (const f of sentono) f(); };
export const corsoOra = (): Corso | null => corso;
export const useCorso = (): Corso | null => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, corsoOra);
export const iniziaCorso = (chiave: string, prova: Id | null): void => su({ chiave, passo: 0, prova });
export const passoA = (passo: number): void => { if (corso) su({ ...corso, passo }); };
export const fermaCorso = (): void => su(null);
export const segnaFatta = (k: string): void => { const { impara } = preferenze(); if (!impara.fatti.includes(k)) cambiaPreferenze({ impara: { ...impara, fatti: [...impara.fatti, k] } }); };
export const segnaVista = (k: string): void => { const { impara } = preferenze(); if (!impara.visti.includes(k)) cambiaPreferenze({ impara: { ...impara, visti: [...impara.visti, k] } }); };
