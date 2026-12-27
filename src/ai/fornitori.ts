// Selezione automatica facoltativa. Ogni motore è un «fornitore» intercambiabile: l'editor non sa quale c'è dietro e funziona anche senza nessuno.
import type { Pixel } from '../maschere/guidata.ts';
import type { Maschera } from '../maschere/maschera.ts';
import type { Rett } from '../nucleo/tipi.ts';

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
  trova(foto: Pixel, riquadro: Rett | null, avanti?: (fase: string) => void): Promise<Maschera>;
}

const elenco: FornitoreAi[] = [];
export const registraFornitore = (f: FornitoreAi): void => { if (!elenco.some((x) => x.id === f.id)) elenco.push(f); };
export const fornitori = (): readonly FornitoreAi[] => elenco;

/** Il motore di serie: una piccola rete neurale che gira nel browser. */
registraFornitore({
  id: 'u2netp', nome: 'U²-Net leggero', dove: 'dispositivo', scarica: 19_400_000,
  descrizione: 'Rete neurale di 4,6 MB che riconosce il soggetto principale: persone, animali, oggetti. Gira sul dispositivo e la foto non esce mai da qui.',
  disponibile: async () => typeof WebAssembly !== 'undefined',
  trova: async (foto, riquadro, avanti) => (await import('./u2net.ts')).trova(foto, riquadro, avanti),
});
