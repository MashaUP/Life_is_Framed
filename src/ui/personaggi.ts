// I personaggi sempre aggiornati, per chi li mostra e per chi li fa parlare.
import { useEffect, useState } from 'react';
import { ascolta } from '../dati/db.ts';
import { leggiPersonaggi, type Personaggio } from '../dati/personaggi.ts';
import { segnalaErrore } from './avvisi.tsx';

export function usePersonaggi(): Personaggio[] | undefined {
  const [v, set] = useState<Personaggio[]>();
  useEffect(() => { let vivo = true; const f = (): void => { void leggiPersonaggi().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  return v;
}
