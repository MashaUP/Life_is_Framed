// Un file aperto in un punto dell'app e guardato in un altro: chi lo apre lo lascia qui, la pagina giusta lo prende appena compare.
import { useEffect } from 'react';
import type { Anteprima } from '../dati/backup.ts';
import { useStabile } from './usa.ts';

let arrivo: Anteprima | null = null;
const aspettano = new Set<() => void>();
export function lasciaArrivo(a: Anteprima): void { arrivo = a; for (const f of aspettano) f(); }
export function useArrivo(mio: (a: Anteprima) => boolean, apri: (a: Anteprima) => void): void {
  const prendi = useStabile(() => { if (arrivo && mio(arrivo)) { const a = arrivo; arrivo = null; apri(a); } });
  useEffect(() => { prendi(); aspettano.add(prendi); return () => { aspettano.delete(prendi); }; }, [prendi]);
}
