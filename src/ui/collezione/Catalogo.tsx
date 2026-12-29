// La vista «Catalogo»: tutto quello che sai dei tuoi giochi in una tabella sola, con le copie, gli acquisti e i totali. Un tocco sul titolo di una colonna la mette in ordine.
import { useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { NOMI_POSSESSO, possesso, type GruppoGiochi, type Ordine } from '../../dati/collezione.ts';
import { dataCorta } from '../../dati/ricordi.ts';
import type { Copia, Gioco } from '../../dati/tipi-dati.ts';
import { eNomeDato, tn } from '../../nucleo/lingue.ts';
import { Stelle } from '../comuni.tsx';
import { AzioniGioco } from './azioni.tsx';
import { useApre } from '../scelta.tsx';
import { useTelefono } from '../usa.ts';
import { anno, Copertina, dettagliCopia, sigla, soldi, Stato, type Dati } from './comuni.tsx';

const COLONNE: readonly (readonly [string, Ordine | null, string])[] = [['Titolo', 'titolo', ''], ['Uscita', 'uscita', 'c-uscita'], ['Partita', null, ''], ['Copie', null, ''], ['Acquisto', 'acquisto', 'c-acquisto'], ['Prezzo', null, 'c-prezzo'], ['Voto', 'voto', '']];

export function Catalogo({ gruppi, d, o, ordina }: { gruppi: readonly GruppoGiochi[]; d: Dati; o: { per: Ordine; crescente: boolean }; ordina: (per: Ordine) => void }): ReactElement {
  const telefono = useTelefono(), tutti = [...new Map(gruppi.flatMap((g) => g.l).map((g) => [g.id, g])).values()], copie = tutti.flatMap((g) => d.per.get(g.id) ?? []), spesa = new Map<string, number>(); for (const c of copie) if (c.prezzo !== null) spesa.set(c.valuta, (spesa.get(c.valuta) ?? 0) + c.prezzo);
  // I numeri del catalogo seguono l'ordine in cui le schede sono nate: non cambiano ordinando la tabella
  const [numeri] = useState(() => new Map([...d.giochi].sort((a, b) => a.creato - b.creato || a.uscita.localeCompare(b.uscita)).map((g, i) => [g.id, i + 1])));
  return (
    <div className="catalogo"><table className="tabella-giochi"><thead><tr><th className="numero"><span className="nascosto">Numero</span></th>{COLONNE.map(([nome, per, classe]) => <th key={nome} className={classe} aria-sort={per && o.per === per ? (o.crescente ? 'ascending' : 'descending') : undefined}>{per ? <button type="button" onClick={() => ordina(per)}>{nome}{o.per === per && (o.crescente ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}</button> : nome}</th>)}<th><span className="nascosto">Azioni</span></th></tr></thead>
      {gruppi.map((q) => <tbody key={q.chiave}>{q.nome && <tr className="testa-gruppo"><th colSpan={9} scope="rowgroup">{q.colore && <i style={{ background: q.colore }} />}{q.nome}<span className="minuto">{q.l.length}</span></th></tr>}{q.l.map((g) => <Riga key={g.id} g={g} copie={d.per.get(g.id) ?? []} n={numeri.get(g.id) ?? d.giochi.length} d={d} telefono={telefono} />)}</tbody>)}
      <tfoot><tr><td colSpan={9}>{tn(tutti.length, '{1} gioco', '{1} giochi')}, {tn(copie.length, '{1} copia', '{1} copie')}{spesa.size > 0 && <>. Spesi {[...spesa].map(([v, n]) => soldi(n, v)).join(' + ')}</>}.</td></tr></tfoot></table></div>
  );
}

function Riga({ g, copie, n, d, telefono }: { g: Gioco; copie: readonly Copia[]; n: number; d: Dati; /** Su uno schermo stretto acquisto e prezzo stanno sotto la copia, non in una colonna. */ telefono: boolean }): ReactElement {
  const apre = useApre(g.id);
  return <tr data-scelta={g.id} className={apre.preso ? 'presa' : undefined}><td className="numero">{apre.segno ?? n}</td><td><a href={`#/collezione/gioco/${g.id}`} {...apre.props}><Copertina g={g} className="mini" /><span><strong>{g.titolo}</strong><span className="minuto">{g.sviluppatore || anno(g)}</span></span></a></td><td className="c-uscita">{anno(g)}</td><td><Stato s={g.progresso.stato} /></td>
    <td>{copie.length ? copie.map((c) => <span key={c.id} className="copia"><b title={c.piattaforma}>{sigla(c.piattaforma) || '?'}</b> {c.formato === 'fisico' ? 'fisica' : 'digitale'}{c.edizione && !eNomeDato(c.edizione, 'Standard') ? <span className="minuto edizione">{c.edizione}</span> : null}{telefono && dettagliCopia(c) && <span className="minuto">{dettagliCopia(c)}</span>}</span>) : <span className="tenue">{NOMI_POSSESSO[possesso(g, copie)]}</span>}</td>
    <td className="c-acquisto">{copie.map((c) => <span key={c.id} className="copia">{c.acquisto ? dataCorta(c.acquisto) : <span className="tenue">–</span>}{c.negozio && <span className="minuto">{c.negozio}</span>}</span>)}</td><td className="c-prezzo">{copie.map((c) => <span key={c.id} className="copia">{c.prezzo !== null ? soldi(c.prezzo, c.valuta) : <span className="tenue">–</span>}</span>)}</td>
    <td>{g.voto > 0 ? <Stelle valore={g.voto} lato={14} /> : <span className="tenue">–</span>}</td><td><AzioniGioco g={g} d={d} /></td></tr>;
}
