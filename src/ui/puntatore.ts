// Con il mouse si indica un oggetto e poi si va verso le sue azioni, che possono stare lontane: lungo la strada non devono sparire.
import { useEffect, useRef } from 'react';
import type { Punto, Rett } from '../nucleo/tipi.ts';
import { useStabile } from './usa.ts';

/** Quanto manca per arrivare a un riquadro; zero se ci si è già. */
export const distanzaDa = (q: Punto, r: Rett): number => Math.hypot(Math.max(r.x - q.x, 0, q.x - r.x - r.w), Math.max(r.y - q.y, 0, q.y - r.y - r.h));
/** Vero se da un punto all'altro ci si è avvicinati alla meta. */
export const siAvvicina = (da: Punto, a: Punto, meta: Rett | null): boolean => !!meta && distanzaDa(a, meta) < distanzaDa(da, meta) - 1;

/**
 * Decide quale oggetto resta acceso mentre il puntatore si muove.
 * Nel vuoto resta acceso l'ultimo. Un altro oggetto si accende subito, tranne quando ci si passa sopra andando verso le azioni di quello acceso:
 * allora si aspetta un attimo, e se il puntatore si ferma lì cambia.
 */
export function useTieni(accendi: (chi: string) => void): (chi: string | null, acceso: string | null, q: Punto, azioni: Rett | null) => void {
  const strada = useRef<{ x: number; y: number; t: number }[]>([]), attesa = useRef<ReturnType<typeof setTimeout>>(undefined), cambia = useStabile(accendi);
  useEffect(() => () => clearTimeout(attesa.current), []);
  return useStabile((chi, acceso, q, azioni) => {
    const t = performance.now(); strada.current = [...strada.current.filter((p) => t - p.t < 140), { ...q, t }]; clearTimeout(attesa.current); if (!chi || chi === acceso) return;
    if (acceso && siAvvicina(strada.current[0]!, q, azioni)) attesa.current = setTimeout(() => { strada.current = []; cambia(chi); }, 350); else cambia(chi);
  });
}
