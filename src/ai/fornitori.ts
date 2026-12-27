// Selezione automatica facoltativa. Ogni motore è un «fornitore» intercambiabile: l'editor non sa quale c'è dietro e funziona anche senza nessuno.
import type { Pixel } from '../maschere/guidata.ts';
import type { Maschera } from '../maschere/maschera.ts';
import type { Rett } from '../nucleo/tipi.ts';
import type { Risultato } from './tipi.ts';

export interface FornitoreAi {
  id: string;
  nome: string;
  /** Dove viene elaborata la foto. Un fornitore «esterno» deve dire chi la riceve e perché, prima di usarla. */
  dove: 'dispositivo' | 'esterno';
  descrizione: string;
  /** Quanto scarica la prima volta, in byte. */
  scarica: number;
  disponibile(): Promise<boolean>;
  /** Trova il soggetto; con un riquadro cerca solo lì dentro. */
  trova(foto: Pixel, riquadro: Rett | null, avanti?: (fase: string) => void, segnale?: AbortSignal): Promise<Maschera>;
  /** Riconosce le cose nella foto: dove sono e che cosa sembrano. Un fornitore può non saperlo fare. */
  riconosci?(foto: Pixel, avanti?: (fase: string) => void, segnale?: AbortSignal): Promise<Risultato>;
  /** La firma di una cosa nella foto, per ritrovarne il nome in un'altra. */
  firma?(foto: Pixel, riquadro: Rett): Promise<Int8Array>;
}

const elenco: FornitoreAi[] = [];
export const registraFornitore = (f: FornitoreAi): void => { if (!elenco.some((x) => x.id === f.id)) elenco.push(f); };
export const fornitori = (): readonly FornitoreAi[] => elenco;

/** Il motore di serie: tre piccole reti neurali che girano nel browser. */
registraFornitore({
  id: 'dispositivo', nome: 'Riconoscimento sul dispositivo', dove: 'dispositivo', scarica: 30_000_000,
  descrizione: 'Tre piccole reti neurali (15 MB in tutto) che ritagliano il soggetto e riconoscono persone, animali, oggetti e luoghi. Girano sul dispositivo e la foto non esce mai da qui.',
  disponibile: async () => typeof WebAssembly !== 'undefined',
  trova: async (foto, riquadro, avanti, segnale) => (await import('./motore.ts')).ritagliaSoggetto(foto, riquadro, avanti, segnale),
  riconosci: async (foto, avanti, segnale) => (await import('./motore.ts')).riconosci(foto, avanti, segnale),
  firma: async (foto, riquadro) => (await import('./motore.ts')).firma(foto, riquadro),
});
