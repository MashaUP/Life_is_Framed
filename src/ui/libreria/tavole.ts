// Le moodboard sempre aggiornate, per chi le mostra e per chi le collega.
import { useEffect, useState } from 'react';
import { ascolta } from '../../dati/db.ts';
import { leggiTavole, type Tavola } from '../../dati/moodboard.ts';
import { segnalaErrore } from '../avvisi.tsx';

export function useTavole(): Tavola[] | undefined {
  const [v, set] = useState<Tavola[]>();
  useEffect(() => { let vivo = true; const f = (): void => { void leggiTavole().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  return v;
}
