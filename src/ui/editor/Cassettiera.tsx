// La cassettiera: quali cassetti si vedono e in che ordine lo decide chi lavora. Una raccolta della Libreria può diventare un cassetto. In modalità essenziale restano i sei che servono sempre.
import { useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, FolderHeart, RotateCcw, Search, SlidersHorizontal, Wand } from 'lucide-react';
import { t } from '../../nucleo/lingue.ts';
import { Finestra, Levetta } from '../comuni.tsx';
import { cambiaPreferenze, PREFERENZE, useLibreria, usePreferenze } from '../usa.ts';
import { piuUsati } from '../usi.ts';
import { CASSETTI } from './Cassetti.tsx';
import type { NomeCassetto } from './stato.ts';

export interface VoceCassetto { v: NomeCassetto; nome: string; icona: ReactElement; titolo: string }
const CERCA: VoceCassetto = { v: 'cerca', nome: 'Cerca', icona: <Search size={21} />, titolo: 'Cerca tra tutti i pezzi' };
/** Quelli che restano in modalità essenziale. */
const SEMPRE: ReadonlySet<string> = new Set(['cerca', 'soggetti', 'interazioni', 'testo', 'adesivi', 'foto', 'atmosfera']);
const TUTTI: readonly VoceCassetto[] = [CERCA, ...CASSETTI];

/** I cassetti di adesso, nell'ordine scelto. Quelli nuovi, che l'ordine salvato non conosce, vanno in fondo. */
export function useCassetti(): { mostra: VoceCassetto[]; tutti: VoceCassetto[] } {
  const { cassetti, essenziale } = usePreferenze(), raccolte = useLibreria('raccolta');
  const mie = cassetti.raccolte.flatMap((id): VoceCassetto[] => { const r = raccolte.find((x) => x.id === id); return r ? [{ v: `raccolta-${id}`, nome: r.nome, icona: <FolderHeart size={21} />, titolo: r.nome }] : []; }), l = [...TUTTI, ...mie], posto = (v: string): number => { const i = cassetti.ordine.indexOf(v); return i < 0 ? 1000 + l.findIndex((x) => x.v === v) : i; }, tutti = [...l].sort((a, b) => posto(a.v) - posto(b.v));
  return { tutti, mostra: tutti.filter((x) => (essenziale ? SEMPRE.has(x.v) || mie.includes(x) : !cassetti.spenti.includes(x.v))) };
}

export function OrdinaCassetti({ chiudi }: { chiudi: () => void }): ReactElement {
  const { cassetti, essenziale } = usePreferenze(), { tutti } = useCassetti(), raccolte = useLibreria('raccolta'), [proposto] = useState(piuUsati), su = (x: Partial<typeof cassetti>): void => cambiaPreferenze({ cassetti: { ...cassetti, ...x } }), v = tutti.map((x) => x.v as string);
  const sposta = (i: number, di: number): void => { const n = [...v], [x] = n.splice(i, 1); n.splice(i + di, 0, x!); su({ ordine: n }); }, diverso = proposto.length > 2 && proposto.slice(0, 4).join() !== v.filter((x) => proposto.includes(x)).slice(0, 4).join();
  return (
    <Finestra titolo="I tuoi cassetti" nome="cassetti" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={() => cambiaPreferenze({ cassetti: PREFERENZE.cassetti, essenziale: false })}><RotateCcw size={16} />Rimetti com’era</button><button type="button" className="p primo spinge" onClick={chiudi}>Fatto</button></>}>
      <div className="colonna">
        <Levetta nome="Solo l’essenziale" spiega="Meno cassetti e meno sezioni. Con «Mostra tutto» torna ogni cosa" attiva={essenziale} cambia={(si) => cambiaPreferenze({ essenziale: si })} />
        {!essenziale && <>
          {diverso && <button type="button" className="p" onClick={() => su({ ordine: [...proposto.filter((x) => v.includes(x)), ...v.filter((x) => !proposto.includes(x))] })}><Wand size={17} />Metti davanti quelli che usi di più</button>}
          <ul className="lista-riquadri">{tutti.map((x, i) => <li key={x.v}><Levetta nome={<span className="riga nome-azione">{x.icona}{x.nome}</span>} attiva={!cassetti.spenti.includes(x.v)} cambia={(si) => su({ spenti: si ? cassetti.spenti.filter((y) => y !== x.v) : [...cassetti.spenti, x.v] })} /><button type="button" className="pi mini" aria-label={t('Sposta prima: {1}', x.nome)} title="Sposta prima" disabled={!i} onClick={() => sposta(i, -1)}><ArrowUp size={17} /></button><button type="button" className="pi mini" aria-label={t('Sposta dopo: {1}', x.nome)} title="Sposta dopo" disabled={i === tutti.length - 1} onClick={() => sposta(i, 1)}><ArrowDown size={17} /></button></li>)}</ul></>}
        <div className="campo"><span className="nome">Le tue raccolte come cassetti</span>{raccolte.length ? <div className="gettoni">{raccolte.map((r) => { const on = cassetti.raccolte.includes(r.id); return <button key={r.id} type="button" className="gettone" aria-pressed={on} onClick={() => su({ raccolte: on ? cassetti.raccolte.filter((y) => y !== r.id) : [...cassetti.raccolte, r.id] })}>{r.nome}</button>; })}</div> : <p className="tenue">Non hai ancora raccolte. Si creano nella Libreria, in «Raccolte».</p>}</div>
      </div>
    </Finestra>
  );
}
export const PersonalizzaCassetti = ({ fai }: { fai: () => void }): ReactElement => <button type="button" className="personalizza-cassetti" aria-label="Scegli e ordina i cassetti" title="Scegli e ordina i cassetti" onClick={fai}><SlidersHorizontal size={19} /><span>Ordina</span></button>;
