// «Com'è nata»: la scena rifatta un passo dopo l'altro, dalla foto alla fine. I passi vengono dalla cronologia dell'editor.
import type { Pagina } from '../nucleo/tipi.ts';
import { tuttoSubito } from './comparse.ts';
import { soloOriginale } from './pagine.ts';

/** Quanti passi si vedono al massimo: oltre, il video sarebbe una raffica. */
export const PASSI_NASCITA = 24;
/** Gli stati diversi della pagina, in ordine. Le ripetizioni e i ritorni di «Annulla» non contano: si tiene ciò che ha portato alla fine. */
export function statiDiversi(passi: readonly Pagina[], fine: Pagina): Pagina[] {
  const l: Pagina[] = []; for (const p of passi) if (p.id === fine.id && p.elementi !== l.at(-1)?.elementi) l.push(p);
  if (l.at(-1)?.elementi !== fine.elementi) l.push(fine); return l;
}
export function comeNata(passi: readonly Pagina[], fine: Pagina): Pagina[] {
  const tutti = statiDiversi(passi, fine), n = Math.min(PASSI_NASCITA, tutti.length), scelti = n < 2 ? tutti : Array.from({ length: n }, (_, i) => tutti[Math.round((i * (tutti.length - 1)) / (n - 1))]!), passo = Math.max(0.55, Math.min(1.1, 14 / Math.max(1, n)));
  return [soloOriginale(fine), ...scelti].map((p, i, l) => { const { camera: _ferma, capitolo: _via, poi: _fine, ...q } = tuttoSubito(p); return { ...q, id: `${fine.id}-${i}`, transizione: 'dissolvenza' as const, durata: i === 0 ? 1.4 : i === l.length - 1 ? 2.6 : passo }; });
}
