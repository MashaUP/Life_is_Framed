export const PUBBLICA: { file: string; password: string; impronta: string; firma: string };
export function chiaveMia(ambiente?: Record<string, string | undefined>, android?: string): string;
export function problemi(badging: string, certificati: string, versione: string, attesa?: string): { guai: string[]; firma: string };
export function pagineDiverse(apk: Uint8Array, sito: string): Promise<{ quante: number; diverse: string[] }>;
export function strumenti(sdk: string): string;
export function controlla(apk: string, sdk: string, con?: { mia?: boolean; sito?: string }): Promise<string>;
