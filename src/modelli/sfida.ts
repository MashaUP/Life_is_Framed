// Le due scene di una sfida, una accanto all'altra, su un foglio di carta con i nomi sotto. È una pagina come le altre: si cambia, si esporta, si rimanda.
import { nuovoId } from '../nucleo/id.ts';
import type { ElFoto, Id, Pagina, Progetto, Tema } from '../nucleo/tipi.ts';
import { creaFoto, creaPagina, creaProgetto, creaTesto, sfondoBase, stileDiario } from '../nucleo/valori.ts';
import { soloOriginale } from './pagine.ts';

export interface Lato { risorsa: Id; w: number; h: number; nome: string }
export function duePerUna(t: Tema, a: Lato, b: Lato): Pagina {
  const H = 900, M = 60, SOTTO = 130, wa = (H * a.w) / a.h, wb = (H * b.w) / b.h, w = Math.round(wa + wb + M * 3), h = H + M + SOTTO;
  const foto = (x: Lato, cx: number, wx: number): ElFoto => creaFoto({ nome: x.nome, risorsa: x.risorsa, origine: { w: x.w, h: x.h }, x: cx, y: M + H / 2, w: wx, h: H }), nome = (x: Lato, cx: number, wx: number): ReturnType<typeof creaTesto> => creaTesto(t, { nome: x.nome, testo: x.nome, x: cx, y: M + H + SOTTO / 2 - 4, w: Math.max(200, wx - 40), stile: stileDiario(t, 62, { colore: '#2b3353' }), rot: -1.5 }), ca = M + wa / 2, cb = M * 2 + wa + wb / 2;
  return creaPagina({ nome: 'Due scene', w, h, modo: 'diario', sfondo: sfondoBase('colore', '#f4f1ea'), elementi: [foto(a, ca, wa), foto(b, cb, wb), nome(a, ca, wa), nome(b, cb, wb)] });
}
/** Il progetto da mandare: solo la foto, con la stessa inquadratura. Niente di ciò che si è già fatto sopra. */
export function invito(p: Pagina, da: Pick<Progetto, 'lingua' | 'tema'>, sfida: { id: Id; chi: string; messaggio: string }, titolo: string): Progetto {
  const q = soloOriginale(p); return creaProgetto('scena', { titolo, lingua: da.lingua, tema: da.tema, revisione: 1, pagine: [{ ...q, id: nuovoId(), nome: 'Scena 1', note: '', elementi: q.elementi.map((e) => ({ ...e, id: nuovoId() })) }], sfida: { id: sfida.id, ruolo: 'ricevuta', chi: '', ...(sfida.chi ? { da: sfida.chi } : {}), messaggio: sfida.messaggio } });
}
/** La propria scena da mandare: solo quella, senza titolo, etichette, luoghi e note del progetto. */
export const scenaDa = (p: Pagina, da: Pick<Progetto, 'tipo' | 'lingua' | 'tema'>, sfida: { id: Id; chi: string; messaggio: string }, titolo: string): Progetto => { const { poi: _poi, ...q } = p; return creaProgetto(da.tipo, { titolo, lingua: da.lingua, tema: da.tema, revisione: 1, pagine: [{ ...q, id: nuovoId(), note: '' }], sfida: { ...sfida, ruolo: 'risposta' } }); };
/** Con chi si può confrontare un progetto: la mia scena con le risposte, una risposta con la mia. */
export const compagni = (p: Pick<Progetto, 'id' | 'sfida'>, tutti: readonly Progetto[]): Progetto[] => (p.sfida ? tutti.filter((x) => x.id !== p.id && x.sfida?.id === p.sfida!.id && (x.sfida.ruolo === 'risposta') !== (p.sfida!.ruolo === 'risposta')) : []);
