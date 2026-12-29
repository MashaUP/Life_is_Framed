// Come si presenta l'app: colori, grandezza delle scritte, lato del pollice. Sono attributi sulla pagina, il resto lo fa il foglio di stile. Le scene e il quaderno non cambiano mai.
import { useLayoutEffect } from 'react';
import type { Preferenze } from '../dati/tipi-dati.ts';
import { coloraBarre } from '../servizi/nativo.ts';
import { useSchermo } from './usa.ts';

export type Aspetto = 'scuro' | 'chiaro' | 'contrasto';
/** Il colore dietro le barre del telefono, uguale a --notte in base.css e aspetti.css. */
const BARRE: Record<Aspetto, string> = { scuro: '#0e1428', chiaro: '#f3f4fb', contrasto: '#000000' };
export function useAspetto(p: Preferenze): void {
  const chiaro = useSchermo('(prefers-color-scheme: light)'), forte = useSchermo('(prefers-contrast: more)'), a: Aspetto = p.aspetto === 'sistema' ? (forte ? 'contrasto' : chiaro ? 'chiaro' : 'scuro') : p.aspetto;
  useLayoutEffect(() => { document.documentElement.dataset.aspetto = a; document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BARRE[a]); coloraBarre(a !== 'chiaro'); }, [a]);
  useLayoutEffect(() => { document.documentElement.dataset.testo = String(p.testo); }, [p.testo]);
  useLayoutEffect(() => { document.documentElement.dataset.mano = p.manoSinistra ? 'sinistra' : 'destra'; }, [p.manoSinistra]);
}
