// Una proposta alla volta, dopo ciò che si è appena fatto: un tocco e succede, con il suo «Annulla». Le regole stanno qui, senza motori e senza riconoscimento.
import { CONTORNI_PRONTI, conPronto } from '../../modelli/contorni.ts';
import { azioniDi, conContorno, nomeDi, soggetti } from '../../modelli/operazioni.ts';
import { conPreset, PRESET } from '../../modelli/preset.ts';
import type { ElFoto } from '../../nucleo/tipi.ts';
import { regolazioniBase } from '../../nucleo/valori.ts';
import { cambiaPreferenze, preferenze } from '../usa.ts';
import { interazioneVeloce } from './Interazioni.tsx';
import type { Editore } from './stato.ts';

export interface Consiglio { id: string; testo: string; fai: (ed: Editore) => void }
/** Quelli già rifiutati o usati, finché l'app resta aperta: la stessa proposta non torna. */
const detti = new Set<string>();
export const basta = (c: Consiglio, chi: string): void => { detti.add(`${chi}:${c.id}`); };
/** Dopo tre rifiuti l'app smette di proporre: si riaccende dalle Impostazioni. */
export function rifiuta(c: Consiglio, chi: string): boolean { basta(c, chi); const r = preferenze().consigli.rifiuti + 1; cambiaPreferenze({ consigli: { accesi: r < 3, rifiuti: r < 3 ? r : 0 } }); return r >= 3; }

const luce = (f: ElFoto): string => { const { fuocoSoggetti: _via, ...r } = f.regolazioni; return JSON.stringify(r); };
export function consiglio(ed: Editore): Consiglio | null {
  if (!preferenze().consigli.accesi || ed.storia.posizione < 1 || ed.stato.occupato || ed.stato.sceglie) return null; // prima si comincia, poi si propone
  const p = ed.pagina, s = ed.soggettoAttivo ?? soggetti(p).at(-1), chi = ed.stato.progetto.id, l: Consiglio[] = [], f = ed.fotoAttiva;
  if (s?.maschera) {
    if (!nomeDi(p, s) && !azioniDi(p, s)) l.push({ id: `nome-${s.id}`, testo: 'Un nome e le azioni?', fai: (e) => interazioneVeloce(e, s.id) });
    else if (s.contorno.visibile && s.contorno.stile !== 'gesso') l.push({ id: `gesso-${s.id}`, testo: 'Contorno a gesso?', fai: (e) => e.modifica('Contorno a gesso', (q) => conContorno(q, s.id, (k) => conPronto(k, CONTORNI_PRONTI.find((x) => x.chiave === 'gesso')!.x), e.opzioniInterazione(s))) });
  }
  if (f?.risorsa && s?.maschera && luce(f) === luce({ ...f, regolazioni: regolazioniBase() })) { const x = PRESET.find((y) => y.id === 'autunno')!; l.push({ id: 'luce', testo: 'Luce d’autunno?', fai: (e) => e.cambia<ElFoto>(`Atmosfera «${x.nome}»`, (q) => ({ ...q, regolazioni: conPreset(q.regolazioni, x.valori) }), null, [f.id]) }); }
  return l.find((x) => !detti.has(`${chi}:${x.id}`)) ?? null;
}
