// Area Diario: cartoline e album, pagine personali, linea del tempo, luoghi, muri, ricordi di gioco, sfide.
import { useMemo, useState, type ReactElement } from 'react';
import { Check, Heart, List, Map as MappaIcona, Plus } from 'lucide-react';
import { metti, prendi, togli } from '../../dati/db.ts';
import { copiePerGioco, possesso } from '../../dati/collezione.ts';
import { dataLunga, nuovoLuogo, nuovoRicordoGioco, titoliGiochi } from '../../dati/ricordi.ts';
import type { Luogo, RicordoGioco, Sfida, SfidaFatta } from '../../dati/tipi-dati.ts';
import { modello, type GruppoModello } from '../../modelli/modelli.ts';
import { SFIDE, type Spunto } from '../../modelli/sfide.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { TipoProgetto } from '../../nucleo/tipi.ts';
import { avvisa, chiudiModulo, conferma, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, Cerca, Finestra, Foto, Invito, Schede, Stelle, Testo } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { usePercorso, vai } from '../percorso.ts';
import { StampaProgetto } from '../pezzi.tsx';
import { ConFoto, GrigliaModelli } from '../ScegliModello.tsx';
import { useTabella } from '../usa.ts';
import { Linea } from './Linea.tsx';
import { Mappa } from './Mappa.tsx';
import { ModuloLuogo, ModuloRicordoGioco, TIPI_RICORDO } from './moduli.tsx';
import { CampoProgetto, Pagine } from './Pagine.tsx';
import './diario.css';

const SCHEDE = [{ v: '', nome: 'Ricordi' }, { v: 'pagine', nome: 'Pagine' }, { v: 'linea', nome: 'Linea del tempo' }, { v: 'luoghi', nome: 'Luoghi' }, { v: 'muri', nome: 'Muri' }, { v: 'giochi', nome: 'Giochi' }, { v: 'sfide', nome: 'Sfide' }] as const;
const TESTE: Record<string, [string, string]> = { '': ['Il tuo diario', 'Cartoline, album e pagine di quaderno fatte con le tue foto.'], pagine: ['Pagine', ''], linea: ['Linea del tempo', 'Tutto quello che hai messo da parte, dal più recente.'], luoghi: ['Luoghi', 'I posti che hai fotografato, e quelli dove vuoi tornare.'], muri: ['Muri', 'Pareti da riempire con foto, biglietti e disegni. Quante ne vuoi.'], giochi: ['Ricordi di gioco', 'Dove eri, con chi, e perché quella scena ti è rimasta.'], sfide: ['Sfide', 'Spunti per quando non sai da dove cominciare. Nessuna scadenza, nessun punteggio.'] };

export function Diario(): ReactElement {
  const p = usePercorso(), s = p[1] ?? '', [t, d] = TESTE[s] ?? TESTE['']!;
  return (
    <div className="pagina-area diario">
      {s !== 'pagine' && <header className="testata"><div><h1>{t}</h1><p>{d}</p></div></header>}
      <Schede etichetta="Sezioni del diario" base="diario" voci={SCHEDE.map((x) => [x.v, x.nome] as const)} attiva={s} />
      {s === 'pagine' ? <Pagine id={p[2]} /> : s === 'linea' ? <Linea /> : s === 'luoghi' ? <Luoghi /> : s === 'muri' ? <Composizioni tipi={['muro']} gruppi={['muri']} nome="I tuoi muri" /> : s === 'giochi' ? <Giochi /> : s === 'sfide' ? <Sfide /> : <Composizioni tipi={['cartolina', 'album', 'collage']} gruppi={['ricordi', 'album', 'collage']} nome="Fatti da te" />}
    </div>
  );
}

function Composizioni({ tipi, gruppi, nome }: { tipi: readonly TipoProgetto[]; gruppi: readonly GruppoModello[]; nome: string }): ReactElement {
  const tutti = useTabella('progetti'), miei = useMemo(() => (tutti ?? []).filter((p) => tipi.includes(p.tipo)).sort((a, b) => b.modificato - a.modificato), [tutti, tipi]);
  return <>{miei.length > 0 && <section style={{ marginBottom: 44 }}><header className="testatina"><h2>{nome}</h2></header><div className="stampe">{miei.map((p, i) => <StampaProgetto key={p.id} p={p} inclina={[-0.8, 0.6, -0.4, 0.9][i % 4]!} />)}</div></section>}<GrigliaModelli gruppi={gruppi} titoli={miei.length > 0 || gruppi.length > 1} /></>;
}

// ── Luoghi ──────────────────────────────────────────────────────────────────────────────────────────────────

function Luoghi(): ReactElement {
  const l = useTabella('luoghi'), [t, setT] = useState(''), [raccolta, setR] = useState(''), [solo, setSolo] = useState(false), [mappa, setMappa] = useState(false), [m, setM] = useState<{ v: Luogo; nuovo: boolean } | null>(null);
  if (!l) return <Attesa />;
  const raccolte = [...new Set(l.map((x) => x.raccolta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'it')), v = l.filter((x) => (!raccolta || x.raccolta === raccolta) && (!solo || x.preferito) && (!t.trim() || `${x.nome} ${x.citta} ${x.paese} ${x.descrizione} ${x.tag.join(' ')}`.toLocaleLowerCase('it').includes(t.trim().toLocaleLowerCase('it')))).sort((a, b) => Number(b.preferito) - Number(a.preferito) || a.nome.localeCompare(b.nome, 'it')), nuovo = <button type="button" className="p primo" onClick={() => setM({ v: nuovoLuogo({ raccolta }), nuovo: true })}><Plus size={17} />Aggiungi un luogo</button>;
  return (
    <>
      {!l.length ? <Invito disegno="segnaposto" titolo="Dove ti piacerebbe tornare?" azioni={nuovo}>Aggiungi i posti delle tue foto. La posizione, se vuoi, la segni tu sulla mappa: l’app non legge mai il GPS.</Invito> : <>
        <div className="attrezzi"><Cerca valore={t} cambia={setT} segnaposto="Cerca un luogo" /><div className="gettoni"><button type="button" className="gettone" aria-pressed={solo} onClick={() => setSolo(!solo)}><Heart size={13} />Preferiti</button>{raccolte.map((r) => <button key={r} type="button" className="gettone" aria-pressed={raccolta === r} onClick={() => setR(raccolta === r ? '' : r)}>{r}</button>)}</div><button type="button" className="p" aria-pressed={mappa} onClick={() => setMappa(!mappa)}>{mappa ? <><List size={17} />Elenco</> : <><MappaIcona size={17} />Mappa</>}</button><span className="spinge">{nuovo}</span></div>
        {mappa && <><Mappa luoghi={v} apri={(x) => setM({ v: x, nuovo: false })} />{!v.some((x) => x.lat !== null) && <p className="tenue" style={{ marginTop: 12 }}>Nessun luogo ha ancora un punto sulla mappa: aprine uno e segnalo tu.</p>}</>}
        {!mappa && <div className="luoghi">{v.map((x) => <button key={x.id} type="button" className="luogo" onClick={() => setM({ v: x, nuovo: false })}>{x.foto[0] ? <Foto id={x.foto[0]} alt="" /> : <span className="senza"><Disegno chiave="segnaposto" lato={46} /></span>}<strong>{x.nome}{x.preferito && <Heart size={14} fill="var(--rosa)" color="var(--rosa)" />}</strong><span className="minuto">{[x.citta, x.paese].filter(Boolean).join(', ')}{x.visitato ? `${x.citta || x.paese ? ' · ' : ''}${dataLunga(x.visitato)}` : ''}</span></button>)}</div>}
        {!v.length && <Invito disegno="lente" titolo="Nessun luogo così" />}</>}
      {m && <ModuloLuogo iniziale={m.v} nuovo={m.nuovo} chiudi={() => setM(null)} />}
    </>
  );
}

// ── Ricordi di gioco ────────────────────────────────────────────────────────────────────────────────────────

export function SchedaRicordo({ r, titolo, apri }: { r: RicordoGioco; titolo?: string | undefined; apri: () => void }): ReactElement { return <button type="button" className="ricordo-gioco" onClick={apri}>{r.foto[0] && <Foto id={r.foto[0]} alt="" />}<span className="testi"><span className="minuto">{TIPI_RICORDO[r.tipo]}{titolo ? `, ${titolo}` : ''}</span><strong>{r.titolo || r.testo.slice(0, 60) || 'Senza titolo'}</strong>{r.testo && r.titolo && <span className="tenue estratto">{r.testo}</span>}<span className="riga">{r.voto > 0 && <Stelle valore={r.voto} lato={15} nome="Importanza" />}<span className="minuto">{[r.data ? dataLunga(r.data) : '', r.conChi ? `con ${r.conChi}` : ''].filter(Boolean).join(', ')}</span></span></span></button>; }
function Giochi(): ReactElement {
  const l = useTabella('ricordiGioco'), giochi = useTabella('giochi'), copie = useTabella('copie'), [tipo, setTipo] = useState<RicordoGioco['tipo'] | ''>(''), [gioco, setGioco] = useState(''), [m, setM] = useState<{ v: RicordoGioco; nuovo: boolean } | null>(null), titoli = useMemo(() => titoliGiochi(giochi ?? []), [giochi]);
  if (!l || !giochi) return <Attesa />;
  const v = l.filter((r) => (!tipo || r.tipo === tipo) && (!gioco || r.giocoId === gioco)).sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.creato - a.creato), con = [...new Set(l.map((r) => r.giocoId).filter((x): x is string => !!x))], c = copiePerGioco(copie ?? []), amati = giochi.filter((g) => g.voto >= 4).sort((a, b) => b.voto - a.voto).slice(0, 6), nuovo = <button type="button" className="p primo" onClick={() => setM({ v: nuovoRicordoGioco({ giocoId: gioco || null, ...(tipo ? { tipo } : {}) }), nuovo: true })}><Plus size={17} />Aggiungi un ricordo</button>;
  return (
    <>
      {amati.length > 0 && <section style={{ marginBottom: 32 }}><header className="testatina"><h2>I giochi che ami</h2></header><ul className="amati">{amati.map((g) => <li key={g.id}><a href={`#/collezione/gioco/${g.id}`}>{g.titolo}</a><Stelle valore={g.voto} lato={15} /><span className="minuto">{possesso(g, c.get(g.id) ?? []) === 'non-posseduto' ? 'non ce l’hai' : ''}</span></li>)}</ul></section>}
      {!l.length ? <Invito disegno="joypad" titolo="La prima volta non si scorda" azioni={nuovo}>Racconta un momento, un personaggio, con chi giocavi. Puoi collegarlo a un gioco della Collezione.</Invito> : <>
        <div className="attrezzi"><div className="gettoni">{(Object.keys(TIPI_RICORDO) as RicordoGioco['tipo'][]).filter((x) => l.some((r) => r.tipo === x)).map((x) => <button key={x} type="button" className="gettone" aria-pressed={tipo === x} onClick={() => setTipo(tipo === x ? '' : x)}>{TIPI_RICORDO[x]}</button>)}</div>{con.length > 1 && <select className="testo ordine" aria-label="Gioco" value={gioco} onChange={(e) => setGioco(e.target.value)}><option value="">Tutti i giochi</option>{con.map((x) => <option key={x} value={x}>{titoli.get(x)}</option>)}</select>}<span className="spinge">{nuovo}</span></div>
        <div className="ricordi-gioco">{v.map((r) => <SchedaRicordo key={r.id} r={r} titolo={r.giocoId ? titoli.get(r.giocoId) : undefined} apri={() => setM({ v: r, nuovo: false })} />)}</div></>}
      {m && <ModuloRicordoGioco iniziale={m.v} nuovo={m.nuovo} chiudi={() => setM(null)} />}
    </>
  );
}

// ── Sfide ───────────────────────────────────────────────────────────────────────────────────────────────────

type Voce = Spunto & { personale?: boolean };
function Sfide(): ReactElement {
  const mie = useTabella('sfide'), fatte = useTabella('sfideFatte'), progetti = useTabella('progetti') ?? [], [vista, setVista] = useState<'tutte' | 'da-fare' | 'fatte'>('tutte'), [apri, setApri] = useState<Voce | null>(null), [nuova, setNuova] = useState(false), [parti, setParti] = useState<string | null>(null);
  if (!mie || !fatte) return <Attesa />;
  const f = new Map(fatte.map((x) => [x.id, x])), tutte: Voce[] = [...mie.map((s) => ({ ...s, personale: true })), ...SFIDE], v = tutte.filter((s) => vista === 'tutte' || (vista === 'fatte') === !!f.get(s.id)?.fatta);
  return (
    <>
      <div className="attrezzi"><div className="gettoni">{([['tutte', 'Tutte'], ['da-fare', 'Da fare'], ['fatte', 'Fatte']] as const).map(([k, n]) => <button key={k} type="button" className="gettone" aria-pressed={vista === k} onClick={() => setVista(k)}>{n}</button>)}</div><span className="spinge"><button type="button" className="p" onClick={() => setNuova(true)}><Plus size={17} />Inventane una</button></span></div>
      <ul className="sfide">{v.map((s) => { const x = f.get(s.id), p = x?.progettoId ? progetti.find((q) => q.id === x.progettoId) : undefined; return <li key={s.id} className={x?.fatta ? 'fatta' : undefined}><button type="button" onClick={() => setApri(s)}><Disegno chiave={s.icona || 'stella'} lato={44} spessore={5} /><span><strong>{s.titolo}</strong><span className="tenue">{s.descrizione}</span>{x?.fatta && <span className="minuto"><Check size={13} /> Fatta{p ? ` con «${p.titolo}»` : ''}</span>}</span></button></li>; })}</ul>
      {!v.length && <Invito disegno="stella" titolo={vista === 'fatte' ? 'Ancora nessuna, e va bene così' : 'Le hai fatte tutte'} />}
      {apri && <FinestraSfida s={apri} x={f.get(apri.id)} chiudi={() => setApri(null)} parti={() => { if (apri.vai) vai(apri.vai); else setParti(apri.modello ?? 'incontro'); setApri(null); }} />}
      {nuova && <NuovaSfida chiudi={() => setNuova(false)} />}
      {parti && modello(parti) && <ConFoto m={modello(parti)!} chiudi={() => setParti(null)} />}
    </>
  );
}
function FinestraSfida({ s, x, chiudi, parti }: { s: Voce; x: SfidaFatta | undefined; chiudi: () => void; parti: () => void }): ReactElement {
  const [note, setNote] = useState(x?.note ?? ''), [prog, setProg] = useState(x?.progettoId ?? null), salva = async (fatta: boolean): Promise<void> => { try { await metti('sfideFatte', { id: s.id, fatta, quando: Date.now(), progettoId: prog, note }); chiudi(); if (fatta && !x?.fatta) avvisa('Bella. È tra quelle fatte.'); } catch (e) { segnalaErrore(e); } };
  const lascia = async (): Promise<void> => { if (note !== (x?.note ?? '') || prog !== (x?.progettoId ?? null)) await salva(x?.fatta ?? false); else chiudi(); }; // note e progetto non si perdono mai
  return <Finestra titolo={s.titolo} chiudi={() => void lascia()} piede={<>{s.personale && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={() => void conferma({ titolo: `Eliminare «${s.titolo}»?`, si: 'Elimina', pericolo: true }).then(async (si) => { if (!si) return; const mia = await prendi('sfide', s.id); if (await eliminaPerOra(`«${s.titolo}» eliminata`, async () => { await togli('sfide', s.id); return async () => { if (mia) await metti('sfide', mia); }; })) chiudi(); }).catch((e: unknown) => segnalaErrore(e))}>Elimina</button>}<button type="button" className="p" onClick={() => void salva(!x?.fatta)}>{x?.fatta ? 'Non è ancora fatta' : <><Check size={17} />Segna come fatta</>}</button><button type="button" className="p primo" onClick={() => void lascia().then(parti)}>Comincia</button></>}><div className="colonna"><p>{s.descrizione}</p><CampoProgetto nome="Il progetto con cui l’hai fatta" valore={prog} cambia={setProg} /><Campo nome="Note"><Area value={note} onChange={(e) => setNote(e.target.value)} /></Campo></div></Finestra>;
}
function NuovaSfida({ chiudi }: { chiudi: () => void }): ReactElement {
  const [vuota] = useState<Sfida>(() => ({ id: nuovoId('sfida'), titolo: '', descrizione: '', icona: 'stella', personale: true })), [v, set] = useState(vuota), esci = (): void => void chiudiModulo(vuota, v, chiudi);
  return <Finestra titolo="Una sfida tua" chiudi={esci} piede={<><button type="button" className="p vuoto" onClick={esci}>Annulla</button><button type="button" className="p primo" disabled={!v.titolo.trim()} onClick={() => void metti('sfide', v).then(chiudi).catch((e: unknown) => segnalaErrore(e))}>Aggiungi</button></>}><div className="colonna"><Campo nome="Titolo"><Testo autoFocus value={v.titolo} maxLength={80} onChange={(e) => set({ ...v, titolo: e.target.value })} /></Campo><Campo nome="Che cosa bisogna fare"><Area value={v.descrizione} onChange={(e) => set({ ...v, descrizione: e.target.value })} /></Campo><div className="campo"><span className="nome">Disegno</span><div className="decori">{['stella', 'cuore', 'sole', 'luna', 'fotocamera', 'rondine', 'farfalla', 'gatto', 'faro', 'bicicletta', 'nota', 'tazza'].map((k) => <button key={k} type="button" aria-label={k} aria-pressed={v.icona === k} onClick={() => set({ ...v, icona: k })}><Disegno chiave={k} lato={30} /></button>)}</div></div></div></Finestra>;
}
