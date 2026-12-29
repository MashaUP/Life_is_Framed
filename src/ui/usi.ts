// Contatori che restano su questo dispositivo: quali cassetti si aprono, quante volte si annulla o si elimina. Solo numeri, mai testi. Si vedono e si spengono in Impostazioni › Con le dita.
// Servono a una cosa: proporre di mettere davanti i cassetti che si usano di più.
import { cambiaPreferenze, preferenze } from './usa.ts';

export type Azione = 'cassetto' | 'annulla' | 'elimina' | 'esporta' | 'riavvolgi';
export function segnaUso(che: Azione, quale = ''): void {
  const u = preferenze().usi; if (!u.conta) return;
  if (che === 'cassetto') cambiaPreferenze({ usi: { ...u, cassetti: { ...u.cassetti, [quale]: (u.cassetti[quale] ?? 0) + 1 } } }); else cambiaPreferenze({ usi: { ...u, azioni: { ...u.azioni, [che]: (u.azioni[che] ?? 0) + 1 } } });
}
/** I cassetti dal più usato. Si propone un ordine solo quando c'è qualcosa da contare. */
export function piuUsati(): string[] { const c = Object.entries(preferenze().usi.cassetti); return c.reduce((s, [, n]) => s + n, 0) < 20 ? [] : c.sort((a, b) => b[1] - a[1]).map(([k]) => k); }
export const azzeraUsi = (): void => { const u = preferenze().usi; cambiaPreferenze({ usi: { ...u, cassetti: {}, azioni: {} } }); };
