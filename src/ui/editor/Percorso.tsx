// Il percorso a passi: ritaglia, soggetto, nome e azioni, luce, esporta. «Avanti» sta sempre nello stesso punto e ogni passo si può saltare. Apre i cassetti e gli strumenti di sempre: qui non c'è una seconda interfaccia.
import type { ReactElement } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { azioniDi, nomeDi, soggetti } from '../../modelli/operazioni.ts';
import { interazioneVeloce } from './Interazioni.tsx';
import { useEditore, type Editore } from './stato.ts';

interface Tappa { nome: string; fai: (ed: Editore) => void; /** Che cosa chiudere prima di passare oltre. */ lascia?: (ed: Editore) => void }
const ultimo = (ed: Editore): ReturnType<typeof soggetti>[number] | undefined => ed.soggettoAttivo ?? soggetti(ed.pagina).at(-1);
export const TAPPE: readonly Tappa[] = [
  { nome: 'Ritaglia la foto', fai: (ed) => { ed.imposta({ foglio: null }); if (ed.fotoAttiva) ed.usa('ritaglia'); }, lascia: (ed) => { if (ed.stato.strumento === 'ritaglia') ed.tavolo?.ritaglio.applica(); } },
  { nome: 'Scegli il soggetto', fai: (ed) => { if (ed.telefono) ed.usa('guidata', { foglio: null }); else { ed.apri('soggetti', true); ed.usa('guidata'); } }, lascia: (ed) => ed.usa('seleziona') },
  { nome: 'Dagli un nome e delle azioni', fai: (ed) => { const s = ultimo(ed); if (!s) return; if (s.maschera && !nomeDi(ed.pagina, s) && !azioniDi(ed.pagina, s)) interazioneVeloce(ed, s.id); ed.scegli([s.id]); ed.imposta(ed.telefono ? { foglio: 'proprieta' } : { scheda: 'proprieta' }); }, lascia: (ed) => ed.imposta({ foglio: null }) },
  { nome: 'Regola luce e colore', fai: (ed) => ed.apri('atmosfera', true), lascia: (ed) => ed.imposta({ foglio: null }) },
  { nome: 'Esporta', fai: () => document.dispatchEvent(new Event('lif:esporta')) },
];

export function PercorsoPassi({ i, vai }: { i: number; vai: (i: number | null) => void }): ReactElement {
  const ed = useEditore(), x = TAPPE[i]!, ultima = i === TAPPE.length - 1, passa = (n: number): void => { x.lascia?.(ed); if (n >= TAPPE.length) { vai(null); return; } vai(n); TAPPE[n]!.fai(ed); };
  return <div className="percorso-passi" role="group" aria-label="Percorso a passi"><button type="button" className="pi mini" aria-label="Esci dal percorso" title="Esci dal percorso" onClick={() => { x.lascia?.(ed); vai(null); }}><X size={17} /></button><span className="punti" aria-hidden="true">{TAPPE.map((_, j) => <i key={j} className={j < i ? 'fatto' : j === i ? 'ora' : undefined} />)}</span><span className="taglia" role="status">{i + 1} di {TAPPE.length}: <strong>{x.nome}</strong></span>{ultima ? <button type="button" className="p piccolo primo spinge" onClick={() => { x.fai(ed); vai(null); }}>Esporta</button> : <button type="button" className="p piccolo primo spinge" onClick={() => passa(i + 1)}>Avanti<ArrowRight size={16} /></button>}</div>;
}
export const comincia = (ed: Editore): number => { const i = ed.fotoAttiva ? 0 : 1; TAPPE[i]!.fai(ed); return i; };
