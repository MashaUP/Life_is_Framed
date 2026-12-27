// Statistiche calcolate dai dati salvati, mai scritte a mano. Un solo colore per le quantità; i due formati hanno colori provati per chi confonde i toni.
import { useMemo, useState, type ReactElement } from 'react';
import { NOMI_STATO, statistiche, type Filtri } from '../../dati/collezione.ts';
import { dataLunga } from '../../dati/ricordi.ts';
import type { Gioco } from '../../dati/tipi-dati.ts';
import { Invito, Tendina } from '../comuni.tsx';
import { vai } from '../percorso.ts';
import { impostaFiltri } from './Collezione.tsx';
import { soldi, type Dati } from './comuni.tsx';
import { linguaApp, t, tn } from '../../nucleo/lingue.ts';

interface Barra { nome: string; n: number; quali: string[]; f?: Partial<Filtri> | undefined; /** Scritto dopo il numero. */ poi?: string }
export function Statistiche({ d }: { d: Dati }): ReactElement {
  const [serie, setSerie] = useState(''), giochi = useMemo(() => (serie ? d.giochi.filter((g) => g.franchiseId === serie) : d.giochi), [d, serie]), s = useMemo(() => statistiche(giochi, d.copie), [giochi, d.copie]), filtro = (f: Partial<Filtri>) => (): void => { impostaFiltri({ ...f, ...(serie ? { franchise: serie } : {}) }); vai('/collezione'); }, titoli = new Map(giochi.map((g) => [g.id, g.titolo]));
  if (!d.giochi.length) return <Invito disegno="joypad" titolo="Ancora niente da contare">Aggiungi un gioco alla collezione e qui compaiono i conti.</Invito>;
  const F: Partial<Record<keyof typeof NOMI_STATO, Filtri['stato']>> = { 'non-iniziato': 'non-iniziati', 'in-corso': 'in-corso', 'in-pausa': 'in-pausa', abbandonato: 'abbandonati' }, copie = d.copie.filter((c) => titoli.has(c.giocoId));
  const numeri: [string, number, Partial<Filtri>][] = [['nel catalogo', s.voci, {}], [t('posseduti'), s.posseduti, { possesso: 'posseduti' }], ['non posseduti', s.nonPosseduti, { possesso: 'non-posseduti' }], [t('giocati'), s.giocati, { stato: 'giocati' }], [t('completati'), s.completati, { stato: 'completati' }], ['in corso', s.inCorso, { stato: 'in-corso' }], ['non iniziati', s.nonIniziati, { stato: 'non-iniziati' }], ['nei desideri', s.desiderati, { desideri: true }], ['da recuperare', s.arretrati.length, { possesso: 'posseduti', stato: 'non-iniziati' }]];
  const stati: Barra[] = s.perStato.filter((x) => x.quanti).map((x) => ({ nome: NOMI_STATO[x.stato], n: x.quanti, quali: giochi.filter((g) => g.progresso.stato === x.stato).map((g) => g.titolo), f: F[x.stato] ? { stato: F[x.stato]! } : x.stato === 'giocato' ? { stato: 'giocati' } : { stato: 'completati' } })), piatt: Barra[] = s.piattaforme.map((x) => ({ nome: x.nome, n: x.quante, quali: [...new Set(copie.filter((c) => (c.piattaforma || 'Altro') === x.nome).map((c) => titoli.get(c.giocoId)!))], f: { piattaforma: x.nome, possesso: 'posseduti' } })), tot = s.copieFisiche + s.copieDigitali;
  const nomi = new Map(d.franchise.map((f) => [f.id, f.nome])), decimi = (n: number): string => n.toLocaleString(linguaApp(), { maximumFractionDigits: 1 }), voti: Barra[] = s.perVoto.map((x) => ({ nome: '★'.repeat(x.stelle), n: x.giochi.length, quali: x.giochi.map((g) => g.titolo), f: { voto: x.stelle } })), perSerie: Barra[] = s.perSerie.map((x) => ({ nome: nomi.get(x.id) ?? '', n: x.posseduti, quali: x.giochi.map((g) => g.titolo), f: { franchise: x.id }, poi: x.voto ? `${decimi(x.voto)} ★` : '' })), presi = s.perAnno.some((x) => x.presi.length), finiti = s.perAnno.some((x) => x.finiti.length), curiosi = curiosita(giochi, d);
  return (
    <div className="statistiche">
      {d.franchise.length > 1 && <div className="attrezzi"><span style={{ width: 260 }}><Tendina etichetta="Serie" valore={serie} voci={[{ v: '', nome: 'Tutte le serie' }, ...d.franchise.map((f) => ({ v: f.id, nome: f.nome }))]} cambia={setSerie} /></span></div>}
      <ul className="numeri">{numeri.map(([nome, n, f]) => <li key={nome}><button type="button" onClick={filtro(f)}><b>{n}</b><span>{nome}</span></button></li>)}</ul>
      <div className="grafici">
        <section><h2>A che punto sei</h2><Barre l={stati} vai={filtro} unita={(n) => tn(n, '{1} gioco', '{1} giochi')} /></section>
        <section><h2>Le copie per piattaforma</h2>{piatt.length ? <Barre l={piatt} vai={filtro} unita={(n) => tn(n, '{1} copia', '{1} copie')} /> : <p className="tenue">Segna le tue copie e vedrai su cosa giochi di più.</p>}</section>
        <section><h2>Fisiche e digitali</h2>{tot ? <><div className="spartita" role="img" aria-label={`${s.copieFisiche} copie fisiche e ${s.copieDigitali} digitali`}>{s.copieFisiche > 0 && <i className="fisico" style={{ flexGrow: s.copieFisiche }} title={`Fisiche: ${s.copieFisiche}`} />}{s.copieDigitali > 0 && <i className="digitale" style={{ flexGrow: s.copieDigitali }} title={`Digitali: ${s.copieDigitali}`} />}</div><ul className="legenda"><li><i className="fisico" />Fisiche <b>{s.copieFisiche}</b></li><li><i className="digitale" />Digitali <b>{s.copieDigitali}</b></li></ul></> : <p className="tenue">Nessuna copia segnata, per ora.</p>}</section>
        <section><h2>Voto medio</h2>{s.votoMedio !== null ? <p className="grande"><b>{s.votoMedio.toLocaleString(linguaApp(), { maximumFractionDigits: 1 })}</b> {tn(s.votati, 'su 5, da un gioco votato', 'su 5, da {1} giochi votati')}</p> : <p className="tenue">Dai un voto a un gioco per vederlo qui.</p>}{s.spesa.length > 0 && <><h2 style={{ marginTop: 26 }}>Quanto hai speso</h2>{s.spesa.map((x) => <p key={x.valuta} className="grande"><b>{soldi(x.totale, x.valuta)}</b> {tn(x.copie, 'in una copia con un prezzo', 'in {1} copie con un prezzo')}</p>)}</>}</section>
        {s.votati > 0 && <section><h2>I tuoi voti</h2><Barre l={voti} vai={filtro} unita={(n) => tn(n, '{1} gioco', '{1} giochi')} /></section>}
        {!serie && perSerie.length > 1 && <section><h2>Le tue serie</h2><Barre l={perSerie.slice(0, 8)} vai={filtro} unita={(n) => tn(n, '{1} posseduto', '{1} posseduti')} /></section>}
        {presi && <section><h2>Entrati in casa ogni anno</h2><Colonne l={s.perAnno.map((x) => ({ anno: x.anno, giochi: x.presi }))} /></section>}
        {finiti && <section><h2>Finiti ogni anno</h2><Colonne l={s.perAnno.map((x) => ({ anno: x.anno, giochi: x.finiti }))} /></section>}
        {curiosi.length > 0 && <section><h2>Curiosità</h2><ul className="curiosi">{curiosi.map((x) => <li key={x.testo}><a href={`#/collezione/gioco/${x.id}`}>{x.titolo}</a> <span className="tenue">{x.testo}</span></li>)}</ul></section>}
      </div>
    </div>
  );
}

function Barre({ l, vai: apri, unita }: { l: readonly Barra[]; vai: (f: Partial<Filtri>) => () => void; unita: (n: number) => string }): ReactElement {
  const max = Math.max(...l.map((x) => x.n), 1);
  return <ul className="barre">{l.map((x) => <li key={x.nome}><button type="button" aria-label={t('{1}: {2}. Mostrali', x.nome, unita(x.n))} onClick={x.f ? apri(x.f) : undefined}><span className="nome">{x.nome}</span><span className="pista"><i style={{ width: `${(x.n / max) * 100}%` }} /><b>{x.n}</b>{x.poi && <em>{x.poi}</em>}</span><span className="suggerimento" role="tooltip">{x.quali.slice(0, 6).join(', ')}{x.quali.length > 6 ? ` e altri ${x.quali.length - 6}` : ''}</span></button></li>)}</ul>;
}

/** Una colonna per anno. Sotto i nomi degli anni, sopra il numero: così si legge anche senza passarci sopra. */
function Colonne({ l }: { l: readonly { anno: number; giochi: readonly Gioco[] }[] }): ReactElement {
  const max = Math.max(1, ...l.map((x) => x.giochi.length));
  return <ol className="colonne-anni" style={{ gridTemplateColumns: `repeat(${l.length}, minmax(0, 1fr))` }}>{l.map((x) => <li key={x.anno} title={x.giochi.map((g) => g.titolo).join(', ') || undefined}><b>{x.giochi.length || ''}</b><i style={{ height: `${(x.giochi.length / max) * 100}%` }} className={x.giochi.length ? undefined : 'zero'} /><span>{l.length > 12 ? `’${String(x.anno).slice(2)}` : x.anno}</span></li>)}</ol>;
}

/** Due cose che i numeri non dicono: chi aspetta da più tempo e chi è finito più in fretta. */
function curiosita(giochi: readonly Gioco[], d: Dati): { id: string; titolo: string; testo: string }[] {
  const l: { id: string; titolo: string; testo: string }[] = [], attesa = giochi.flatMap((g) => { const a = (d.per.get(g.id) ?? []).map((c) => c.acquisto).filter((x) => x.length === 10).sort()[0]; return a && g.progresso.stato === 'non-iniziato' ? [{ g, a }] : []; }).sort((x, y) => x.a.localeCompare(y.a))[0]; if (attesa) l.push({ id: attesa.g.id, titolo: attesa.g.titolo, testo: `aspetta di essere giocato dal ${dataLunga(attesa.a)}` });
  const lampo = giochi.flatMap((g) => { const { inizio: i, fine: f } = g.progresso; return i.length === 10 && f.length === 10 && f >= i ? [{ g, n: Math.round((Date.parse(f) - Date.parse(i)) / 86_400_000) + 1 }] : []; }).sort((x, y) => x.n - y.n)[0]; if (lampo) l.push({ id: lampo.g.id, titolo: lampo.g.titolo, testo: tn(lampo.n, 'finito in un giorno solo', 'finito in {1} giorni, più in fretta di tutti') });
  return l;
}
