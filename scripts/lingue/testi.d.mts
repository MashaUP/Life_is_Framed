import type { Plugin } from 'vite';

export interface TestoTrovato { k: string; tipo: string; riga: number; manca?: true }
export const haLettere: (s: string) => boolean;
export const sembraTesto: (s: string) => boolean;
export function lavora(codice: string, file: string, chiavi: ReadonlySet<string> | null): { codice: string; trovati: TestoTrovato[]; dubbi: { k: string; riga: number }[]; usaT: boolean; usaJ: boolean };
export function lingue(chiavi: () => ReadonlySet<string>): Plugin;
