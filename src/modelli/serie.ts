// Lavorare in serie: lo stesso aspetto su tutte le scene, la stessa scena con altre foto, uno stile che passa da una foto alla prossima.
import type { ElFoto, Elemento, ElOverlay, Id, Pagina, Regolazioni } from '../nucleo/tipi.ts';
import { cambiaTipo, conCornice } from './cornici.ts';
import { fotoPrincipale } from './operazioni.ts';
import { conFoto, paginaDaFoto, type FotoScelta } from './pagine.ts';

export type CheOvunque = 'luce' | 'cornice' | 'effetti';
/** Le regolazioni di una foto portate su un'altra: il punto di fuoco resta quello di chi le riceve, perché dipende da dove sta il soggetto. */
export const luceSu = (da: Regolazioni, a: Regolazioni): Regolazioni => ({ ...da, fuocoSoggetti: a.fuocoSoggetti, fuocoX: a.fuocoX, fuocoY: a.fuocoY, fuocoRaggio: a.fuocoRaggio, fuocoSfuma: a.fuocoSfuma });
const effetti = (p: Pagina): ElOverlay[] => p.elementi.filter((e): e is ElOverlay => e.tipo === 'overlay' && !e.automatico);
/** Un effetto copre la pagina intera: su una pagina di altra misura si allarga con lei. */
const effettoPer = (e: ElOverlay, da: Pagina, a: Pagina, id: () => Id): ElOverlay => ({ ...e, id: id(), x: (e.x / da.w) * a.w, y: (e.y / da.h) * a.h, gruppo: null, soggetto: null, dietro: null });

/** La luce, la cornice o gli effetti di una pagina su tutte le altre. Chi li aveva già li cambia, il resto della scena non si tocca. */
export function ovunque(pagine: readonly Pagina[], modello: Pagina, foto: ElFoto | undefined, che: CheOvunque, id: () => Id): Pagina[] {
  const miei = effetti(modello), f0 = foto ?? fotoPrincipale(modello);
  return pagine.map((p) => {
    if (p.id === modello.id) return p;
    if (che === 'effetti') { const senza = p.elementi.filter((e) => !(e.tipo === 'overlay' && !e.automatico)); return { ...p, elementi: [...senza, ...miei.map((e) => effettoPer(e, modello, p, id))] }; }
    if (!f0) return p;
    if (che === 'luce') return { ...p, elementi: p.elementi.map((e) => (e.tipo === 'foto' && e.risorsa ? { ...e, regolazioni: luceSu(f0.regolazioni, e.regolazioni) } : e)) };
    const sue = fotoPrincipale(p); return sue ? conCornice(p, sue.id, { ...cambiaTipo(f0.cornice, f0.cornice.tipo), ...f0.cornice, didascalia: sue.cornice.didascalia }) : p;
  });
}

/** La stessa impaginazione con un'altra foto. I soggetti se ne vanno, perché sono ritagliati nella foto di prima; nomi e azioni restano da sistemare. */
export function stessaScena(p: Pagina, foto: FotoScelta, nome: string): Pagina {
  const f0 = fotoPrincipale(p), via = new Set(p.elementi.filter((e) => e.tipo === 'soggetto').map((e) => e.id)), libero = (e: Elemento): Elemento => ({ ...e, soggetto: e.soggetto && via.has(e.soggetto) ? null : e.soggetto, dietro: e.dietro && via.has(e.dietro) ? null : e.dietro });
  return { ...p, nome, note: '', elementi: p.elementi.filter((e) => !via.has(e.id)).map((e): Elemento => {
    if (e.tipo === 'foto' && f0 && (e.id === f0.id || (e.risorsa && e.risorsa === f0.risorsa))) { const { prospettiva: _via, ...x } = conFoto(e, foto); return libero({ ...x, regolazioni: { ...x.regolazioni, fuocoSoggetti: [] }, cornice: { ...x.cornice, didascalia: '' } }); }
    return libero(e);
  }) };
}

/** Una scena nuova con l'aspetto di un'altra: luce, cornice, effetti. Il formato segue la foto. */
export function conStileDi(modello: Pagina, foto: FotoScelta, nome: string, id: () => Id): Pagina {
  let p = paginaDaFoto(foto, { nome }); const f0 = fotoPrincipale(modello), f = fotoPrincipale(p); if (!f0 || !f) return p;
  p = { ...p, elementi: p.elementi.map((e) => (e.id === f.id && e.tipo === 'foto' ? { ...e, regolazioni: luceSu(f0.regolazioni, e.regolazioni) } : e)) };
  if (f0.cornice.tipo !== 'nessuna') p = conCornice(p, f.id, { ...f0.cornice, didascalia: '' });
  return { ...p, elementi: [...p.elementi, ...effetti(modello).map((e) => effettoPer(e, modello, p, id))] };
}
