// Statistiche calcolate dai dati salvati, mai scritte a mano. Un solo colore per le quantità; i due formati hanno colori provati per chi confonde i toni.
import { useMemo, useState, type ReactElement } from 'react';
import { NOMI_STATO, statistiche, type Filtri } from '../../dati/collezione.ts';
import { Invito, Tendina } from '../comuni.tsx';
import { vai } from '../percorso.ts';
import { impostaFiltri } from './Collezione.tsx';
import { soldi, type Dati } from './comuni.tsx';

interface Barra { nome: string; n: number; quali: string[]; f?: Partial<Filtri> | undefined }
export function Statistiche({ d }: { d: Dati }): ReactElement {
  const [serie, setSerie] = useState(''), giochi = useMemo(() => (serie ? d.giochi.filter((g) => g.franchiseId === serie) : d.giochi), [d, serie]), s = useMemo(() => statistiche(giochi, d.copie), [giochi, d.copie]), filtro = (f: Partial<Filtri>) => (): void => { impostaFiltri({ ...f, ...(serie ? { franchise: serie } : {}) }); vai('/collezione'); }, titoli = new Map(giochi.map((g) => [g.id, g.titolo]));
  if (!d.giochi.length) return <Invito disegno="joypad" titolo="Ancora niente da contare">Aggiungi un gioco alla collezione e qui compaiono i conti.</Invito>;
  const F: Partial<Record<keyof typeof NOMI_STATO, Filtri['stato']>> = { 'non-iniziato': 'non-iniziati', 'in-corso': 'in-corso', 'in-pausa': 'in-pausa', abbandonato: 'abbandonati' }, copie = d.copie.filter((c) => titoli.has(c.giocoId));
  const numeri: [string, number, Partial<Filtri>][] = [['nel catalogo', s.voci, {}], ['posseduti', s.posseduti, { possesso: 'posseduti' }], ['non posseduti', s.nonPosseduti, { possesso: 'non-posseduti' }], ['giocati', s.giocati, { stato: 'giocati' }], ['completati', s.completati, { stato: 'completati' }], ['in corso', s.inCorso, { stato: 'in-corso' }], ['non iniziati', s.nonIniziati, { stato: 'non-iniziati' }], ['nei desideri', s.desiderati, { desideri: true }]];
  const stati: Barra[] = s.perStato.filter((x) => x.quanti).map((x) => ({ nome: NOMI_STATO[x.stato], n: x.quanti, quali: giochi.filter((g) => g.progresso.stato === x.stato).map((g) => g.titolo), f: F[x.stato] ? { stato: F[x.stato]! } : x.stato === 'giocato' ? { stato: 'giocati' } : { stato: 'completati' } })), piatt: Barra[] = s.piattaforme.map((x) => ({ nome: x.nome, n: x.quante, quali: [...new Set(copie.filter((c) => (c.piattaforma || 'Altro') === x.nome).map((c) => titoli.get(c.giocoId)!))], f: { piattaforma: x.nome, possesso: 'posseduti' } })), tot = s.copieFisiche + s.copieDigitali;
  return (
    <div className="statistiche">
      {d.franchise.length > 1 && <div className="attrezzi"><span style={{ width: 260 }}><Tendina etichetta="Serie" valore={serie} voci={[{ v: '', nome: 'Tutte le serie' }, ...d.franchise.map((f) => ({ v: f.id, nome: f.nome }))]} cambia={setSerie} /></span></div>}
      <ul className="numeri">{numeri.map(([nome, n, f]) => <li key={nome}><button type="button" onClick={filtro(f)}><b>{n}</b><span>{nome}</span></button></li>)}</ul>
      <div className="grafici">
        <section><h2>A che punto sei</h2><Barre l={stati} vai={filtro} unita={['gioco', 'giochi']} /></section>
        <section><h2>Le copie per piattaforma</h2>{piatt.length ? <Barre l={piatt} vai={filtro} unita={['copia', 'copie']} /> : <p className="tenue">Segna le tue copie e vedrai su cosa giochi di più.</p>}</section>
        <section><h2>Fisiche e digitali</h2>{tot ? <><div className="spartita" role="img" aria-label={`${s.copieFisiche} copie fisiche e ${s.copieDigitali} digitali`}>{s.copieFisiche > 0 && <i className="fisico" style={{ flexGrow: s.copieFisiche }} title={`Fisiche: ${s.copieFisiche}`} />}{s.copieDigitali > 0 && <i className="digitale" style={{ flexGrow: s.copieDigitali }} title={`Digitali: ${s.copieDigitali}`} />}</div><ul className="legenda"><li><i className="fisico" />Fisiche <b>{s.copieFisiche}</b></li><li><i className="digitale" />Digitali <b>{s.copieDigitali}</b></li></ul></> : <p className="tenue">Nessuna copia segnata, per ora.</p>}</section>
        <section><h2>Voto medio</h2>{s.votoMedio !== null ? <p className="grande"><b>{s.votoMedio.toLocaleString('it', { maximumFractionDigits: 1 })}</b> su 5, da {s.votati} {s.votati === 1 ? 'gioco votato' : 'giochi votati'}</p> : <p className="tenue">Dai un voto a un gioco per vederlo qui.</p>}{s.spesa.length > 0 && <><h2 style={{ marginTop: 26 }}>Quanto hai speso</h2>{s.spesa.map((x) => <p key={x.valuta} className="grande"><b>{soldi(x.totale, x.valuta)}</b> in {x.copie} {x.copie === 1 ? 'copia' : 'copie'} con un prezzo</p>)}</>}</section>
      </div>
    </div>
  );
}

function Barre({ l, vai: apri, unita }: { l: readonly Barra[]; vai: (f: Partial<Filtri>) => () => void; unita: [string, string] }): ReactElement {
  const max = Math.max(...l.map((x) => x.n), 1);
  return <ul className="barre">{l.map((x) => <li key={x.nome}><button type="button" aria-label={`${x.nome}: ${x.n} ${x.n === 1 ? unita[0] : unita[1]}. Mostrali`} onClick={x.f ? apri(x.f) : undefined}><span className="nome">{x.nome}</span><span className="pista"><i style={{ width: `${(x.n / max) * 100}%` }} /><b>{x.n}</b></span><span className="suggerimento" role="tooltip">{x.quali.slice(0, 6).join(', ')}{x.quali.length > 6 ? ` e altri ${x.quali.length - 6}` : ''}</span></button></li>)}</ul>;
}
