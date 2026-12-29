// Area Diario: cartoline e album, pagine personali, linea del tempo, luoghi, muri, ricordi di gioco, sfide.
import { PrimaVolta } from '../guide/PrimaVolta.tsx';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Check, Heart, List, Map as MappaIcona, Plus } from 'lucide-react';
import { metti, prendi } from '../../dati/db.ts';
import { copiePerGioco, possesso } from '../../dati/collezione.ts';
import { attivi } from '../../dati/progetti.ts';
import { componiLinea, dataLunga, nuovoLuogo, nuovoRicordoGioco, oggi, titoliGiochi } from '../../dati/ricordi.ts';
import type { Luogo, RicordoGioco, Sfida, SfidaFatta } from '../../dati/tipi-dati.ts';
import { modello, type GruppoModello } from '../../modelli/modelli.ts';
import { aChePunto, SFIDE, type Spunto } from '../../modelli/sfide.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { TipoProgetto } from '../../nucleo/tipi.ts';
import { butta } from '../../dati/cestino.ts';
import { avvisa, chiudiModulo, eliminaPerOra, segnalaErrore } from '../avvisi.tsx';
import { Area, Attesa, Campo, Cerca, Finestra, Foto, Invito, Schede, Stelle, Testo } from '../comuni.tsx';
import { disegno } from '../../modelli/disegni.ts';
import { Disegno } from '../disegno.tsx';
import { usePercorso, useRicordato, vai } from '../percorso.ts';
import { StampaProgetto } from '../pezzi.tsx';
import { ConFoto, GrigliaModelli } from '../ScegliModello.tsx';
import { useTabella, useTelefono } from '../usa.ts';
import { Attrezzi } from '../vista.tsx';
import { Porta } from './Chiuso.tsx';
import { Linea } from './Linea.tsx';
import { Mappa } from './Mappa.tsx';
import { CampoProgetto, ModuloLuogo, ModuloRicordoGioco, TIPI_RICORDO } from './moduli.tsx';
import { Pagine } from './Pagine.tsx';
import './diario.css';
import { linguaApp, tn } from '../../nucleo/lingue.ts';

const SCHEDE = [{ v: '', nome: 'Ricordi' }, { v: 'pagine', nome: 'Pagine' }, { v: 'linea', nome: 'Linea del tempo' }, { v: 'luoghi', nome: 'Luoghi' }, { v: 'muri', nome: 'Muri' }, { v: 'giochi', nome: 'Giochi' }, { v: 'sfide', nome: 'Sfide' }] as const;
const TESTE: Record<string, [string, string]> = { '': ['Il tuo diario', 'Cartoline, album e pagine di quaderno fatte con le tue foto.'], pagine: ['Pagine', 'Un quaderno solo tuo: quello che è successo, con le foto accanto.'], linea: ['Linea del tempo', 'Tutto quello che hai messo da parte, dal più recente.'], luoghi: ['Luoghi', 'I posti che hai fotografato, e quelli dove vuoi tornare.'], muri: ['Muri', 'Pareti da riempire con foto, biglietti e disegni. Quante ne vuoi.'], giochi: ['Ricordi di gioco', 'Dove eri, con chi, e perché quella scena ti è rimasta.'], sfide: ['Sfide', 'Spunti per quando non sai da dove cominciare. Nessuna scadenza, nessun punteggio.'] };

export const Diario = (): ReactElement => <Porta><Aperto /></Porta>;
function Aperto(): ReactElement {
  const p = usePercorso(), telefono = useTelefono(), s = p[1] ?? '', [t, d] = TESTE[s] ?? TESTE['']!; // sul telefono una pagina aperta prende tutto lo schermo
  return (
    <div className="pagina-area diario">
      {!(s === 'pagine' && p[2] && telefono) && <header className="testata"><div><h1>{t}</h1><p>{d}</p></div></header>}
      <Schede etichetta="Sezioni del diario" base="diario" voci={SCHEDE.map((x) => [x.v, x.nome] as const)} attiva={s} />
      {!s && <PrimaVolta chiave="diario" />}
      {s === 'pagine' ? <Pagine id={p[2]} /> : s === 'linea' ? <Linea id={p[2]} /> : s === 'luoghi' ? <Luoghi id={p[2]} /> : s === 'muri' ? <Composizioni tipi={['muro']} gruppi={['muri']} nome="I tuoi muri" /> : s === 'giochi' ? <Giochi id={p[2]} /> : s === 'sfide' ? <Sfide /> : <Composizioni tipi={['cartolina', 'album', 'collage']} gruppi={['ricordi', 'album', 'collage']} nome="Fatti da te" />}
    </div>
  );
}

function Composizioni({ tipi, gruppi, nome }: { tipi: readonly TipoProgetto[]; gruppi: readonly GruppoModello[]; nome: string }): ReactElement {
  const tutti = useTabella('progetti'), miei = useMemo(() => attivi(tutti).filter((p) => tipi.includes(p.tipo)).sort((a, b) => b.modificato - a.modificato), [tutti, tipi]);
  return <>{miei.length > 0 && <section style={{ marginBottom: 44 }}><header className="testatina"><h2>{nome}</h2></header><div className="stampe">{miei.map((p, i) => <StampaProgetto key={p.id} p={p} inclina={[-0.8, 0.6, -0.4, 0.9][i % 4]!} />)}</div></section>}<GrigliaModelli gruppi={gruppi} titoli={miei.length > 0 || gruppi.length > 1} /></>;
}

// ── Luoghi ──────────────────────────────────────────────────────────────────────────────────────────────────

function Luoghi({ id }: { id?: string | undefined }): ReactElement {
  const l = useTabella('luoghi'), [t, setT] = useRicordato('luoghi-cerca', ''), [raccolta, setR] = useRicordato('luoghi-raccolta', ''), [solo, setSolo] = useRicordato('luoghi-preferiti', false), [mappa, setMappa] = useRicordato('luoghi-mappa', false, true), [m, setM] = useState<{ v: Luogo; nuovo: boolean } | null>(null);
  useEffect(() => { const x = id ? l?.find((y) => y.id === id) : undefined; if (x) setM((q) => q ?? { v: x, nuovo: false }); }, [id, l]);
  if (!l) return <Attesa />;
  const raccolte = [...new Set(l.map((x) => x.raccolta).filter(Boolean))].sort((a, b) => a.localeCompare(b, linguaApp())), v = l.filter((x) => (!raccolta || x.raccolta === raccolta) && (!solo || x.preferito) && (!t.trim() || `${x.nome} ${x.citta} ${x.paese} ${x.descrizione} ${x.tag.join(' ')}`.toLocaleLowerCase().includes(t.trim().toLocaleLowerCase()))).sort((a, b) => Number(b.preferito) - Number(a.preferito) || a.nome.localeCompare(b.nome, linguaApp())), nuovo = <button type="button" className="p primo" onClick={() => setM({ v: nuovoLuogo({ raccolta }), nuovo: true })}><Plus size={17} />Aggiungi un luogo</button>;
  return (
    <>
      {!l.length ? <Invito disegno="segnaposto" titolo="Dove ti piacerebbe tornare?" azioni={nuovo}>Aggiungi i posti delle tue foto. La posizione, se vuoi, la segni tu sulla mappa: l’app non legge mai il GPS.</Invito> : <>
        <Attrezzi cerca={<Cerca valore={t} cambia={setT} segnaposto="Cerca un luogo" />} accesi={(solo ? 1 : 0) + (raccolta ? 1 : 0)} azzera={() => { setSolo(false); setR(''); }} fine={<><button type="button" className="p" aria-pressed={mappa} onClick={() => setMappa(!mappa)}>{mappa ? <><List size={17} />Elenco</> : <><MappaIcona size={17} />Mappa</>}</button>{nuovo}</>}><div className="gettoni"><button type="button" className="gettone" aria-pressed={solo} onClick={() => setSolo(!solo)}><Heart size={13} />Preferiti</button>{raccolte.map((r) => <button key={r} type="button" className="gettone" aria-pressed={raccolta === r} onClick={() => setR(raccolta === r ? '' : r)}>{r}</button>)}</div></Attrezzi>
        {mappa && <><Mappa luoghi={v} apri={(x) => setM({ v: x, nuovo: false })} />{!v.some((x) => x.lat !== null) && <p className="tenue" style={{ marginTop: 12 }}>Nessun luogo ha ancora un punto sulla mappa: aprine uno e segnalo tu.</p>}</>}
        {!mappa && <div className="luoghi">{v.map((x) => <button key={x.id} type="button" className="luogo" onClick={() => setM({ v: x, nuovo: false })}>{x.foto[0] ? <Foto id={x.foto[0]} alt="" /> : <span className="senza"><Disegno chiave="segnaposto" lato={46} /></span>}<strong>{x.nome}{x.preferito && <Heart size={14} fill="var(--rosa)" color="var(--rosa)" />}</strong><span className="minuto">{[x.citta, x.paese].filter(Boolean).join(', ')}{x.visitato ? `${x.citta || x.paese ? ' · ' : ''}${dataLunga(x.visitato)}${(x.visite?.length ?? 0) > 1 ? ` · ${tn(x.visite!.length, 'una volta', '{1} volte')}` : ''}` : ''}</span></button>)}</div>}
        {!v.length && <Invito disegno="lente" titolo="Nessun luogo così" />}</>}
      {m && <ModuloLuogo iniziale={m.v} nuovo={m.nuovo} chiudi={() => { setM(null); if (id) vai('/diario/luoghi', true); }} />}
    </>
  );
}

// ── Ricordi di gioco ────────────────────────────────────────────────────────────────────────────────────────

export function SchedaRicordo({ r, titolo, apri }: { r: RicordoGioco; titolo?: string | undefined; apri: () => void }): ReactElement { return <button type="button" className="ricordo-gioco" onClick={apri}>{r.foto[0] && <Foto id={r.foto[0]} alt="" />}<span className="testi"><span className="minuto">{TIPI_RICORDO[r.tipo]}{titolo ? `, ${titolo}` : ''}</span><strong>{r.titolo || r.testo.slice(0, 60) || 'Senza titolo'}</strong>{r.testo && r.titolo && <span className="tenue estratto">{r.testo}</span>}<span className="riga">{r.voto > 0 && <Stelle valore={r.voto} lato={15} nome="Importanza" />}<span className="minuto">{[r.data ? dataLunga(r.data) : '', r.conChi ? `con ${r.conChi}` : ''].filter(Boolean).join(', ')}</span></span></span></button>; }
function Giochi({ id }: { id?: string | undefined }): ReactElement {
  const l = useTabella('ricordiGioco'), giochi = useTabella('giochi'), copie = useTabella('copie'), [tipo, setTipo] = useRicordato<RicordoGioco['tipo'] | ''>('ricordi-gioco-tipo', ''), [gioco, setGioco] = useRicordato('ricordi-gioco-gioco', ''), [m, setM] = useState<{ v: RicordoGioco; nuovo: boolean } | null>(null), titoli = useMemo(() => titoliGiochi(giochi ?? []), [giochi]);
  useEffect(() => { const x = id ? l?.find((y) => y.id === id) : undefined; if (x) setM((q) => q ?? { v: x, nuovo: false }); }, [id, l]);
  if (!l || !giochi) return <Attesa />;
  const v = l.filter((r) => (!tipo || r.tipo === tipo) && (!gioco || r.giocoId === gioco)).sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.creato - a.creato), con = [...new Set(l.map((r) => r.giocoId).filter((x): x is string => !!x))], c = copiePerGioco(copie ?? []), amati = giochi.filter((g) => g.voto >= 4).sort((a, b) => b.voto - a.voto).slice(0, 6), nuovo = <button type="button" className="p primo" onClick={() => setM({ v: nuovoRicordoGioco({ giocoId: gioco || null, ...(tipo ? { tipo } : {}) }), nuovo: true })}><Plus size={17} />Aggiungi un ricordo</button>;
  return (
    <>
      {amati.length > 0 && <section style={{ marginBottom: 32 }}><header className="testatina"><h2>I giochi che ami</h2></header><ul className="amati">{amati.map((g) => <li key={g.id}><a href={`#/collezione/gioco/${g.id}`}>{g.titolo}</a><Stelle valore={g.voto} lato={15} /><span className="minuto">{possesso(g, c.get(g.id) ?? []) === 'non-posseduto' ? 'non ce l’hai' : ''}</span></li>)}</ul></section>}
      {!l.length ? <Invito disegno="joypad" titolo="La prima volta non si scorda" azioni={nuovo}>Racconta un momento, un personaggio, con chi giocavi. Puoi collegarlo a un gioco della Collezione.</Invito> : <>
        <Attrezzi accesi={(tipo ? 1 : 0) + (gioco ? 1 : 0)} azzera={() => { setTipo(''); setGioco(''); }} fine={nuovo}><div className="gettoni">{(Object.keys(TIPI_RICORDO) as RicordoGioco['tipo'][]).filter((x) => l.some((r) => r.tipo === x)).map((x) => <button key={x} type="button" className="gettone" aria-pressed={tipo === x} onClick={() => setTipo(tipo === x ? '' : x)}>{TIPI_RICORDO[x]}</button>)}</div>{con.length > 1 && <select className="testo ordine" aria-label="Gioco" value={gioco} onChange={(e) => setGioco(e.target.value)}><option value="">Tutti i giochi</option>{con.map((x) => <option key={x} value={x}>{titoli.get(x)}</option>)}</select>}</Attrezzi>
        <div className="ricordi-gioco">{v.map((r) => <SchedaRicordo key={r.id} r={r} titolo={r.giocoId ? titoli.get(r.giocoId) : undefined} apri={() => setM({ v: r, nuovo: false })} />)}</div></>}
      {m && <ModuloRicordoGioco iniziale={m.v} nuovo={m.nuovo} chiudi={() => { setM(null); if (id) vai('/diario/giochi', true); }} />}
    </>
  );
}

// ── Sfide ───────────────────────────────────────────────────────────────────────────────────────────────────

type Voce = Spunto & { personale?: boolean };
function Sfide(): ReactElement {
  const mie = useTabella('sfide'), fatte = useTabella('sfideFatte'), tuttiProgetti = useTabella('progetti'), progetti = useMemo(() => tuttiProgetti ?? [], [tuttiProgetti]), [vista, setVista] = useRicordato<'tutte' | 'da-fare' | 'fatte'>('sfide-vista', 'tutte'), [apri, setApri] = useState<Voce | null>(null), [nuova, setNuova] = useState(false), [parti, setParti] = useState<string | null>(null), diario = useTabella('diario'), ricordi = useTabella('ricordi'), rg = useTabella('ricordiGioco');
  const linea = useMemo(() => componiLinea({ progetti, diario: diario ?? [], ricordi: ricordi ?? [], giochi: rg ?? [], titoli: new Map() }), [progetti, diario, ricordi, rg]);
  if (!mie || !fatte) return <Attesa />;
  const f = new Map(fatte.map((x) => [x.id, x])), tutte: Voce[] = [...mie.map((s) => ({ ...s, personale: true })), ...SFIDE], v = tutte.filter((s) => vista === 'tutte' || (vista === 'fatte') === !!f.get(s.id)?.fatta);
  return (
    <>
      <div className="attrezzi"><div className="gettoni">{([['tutte', 'Tutte'], ['da-fare', 'Da fare'], ['fatte', 'Fatte']] as const).map(([k, n]) => <button key={k} type="button" className="gettone" aria-pressed={vista === k} onClick={() => setVista(k)}>{n}</button>)}</div><span className="spinge"><button type="button" className="p" onClick={() => setNuova(true)}><Plus size={17} />Inventane una</button></span></div>
      <ul className="sfide">{v.map((s) => { const x = f.get(s.id), p = x?.progettoId ? progetti.find((q) => q.id === x.progettoId) : undefined; return <li key={s.id} className={x?.fatta ? 'fatta' : undefined}><button type="button" onClick={() => setApri(s)}><Disegno chiave={s.icona || 'stella'} lato={44} spessore={5} /><span><strong>{s.titolo}</strong><span className="tenue">{s.descrizione}</span>{s.conta && !x?.fatta && <Conto {...aChePunto(s.conta, linea, oggi())} che={s.conta} />}{x?.fatta && <span className="minuto"><Check size={13} /> Fatta{p ? ` con «${p.titolo}»` : ''}</span>}</span></button></li>; })}</ul>
      {!v.length && <Invito disegno="stella" titolo={vista === 'fatte' ? 'Ancora nessuna, e va bene così' : 'Le hai fatte tutte'} />}
      {apri && <FinestraSfida s={apri} x={f.get(apri.id)} chiudi={() => setApri(null)} parti={() => { if (apri.vai) vai(apri.vai); else setParti(apri.modello ?? 'incontro'); setApri(null); }} />}
      {nuova && <NuovaSfida chiudi={() => setNuova(false)} />}
      {parti && modello(parti) && <ConFoto m={modello(parti)!} chiudi={() => setParti(null)} />}
    </>
  );
}
/** Quello che l'app può contare da sola. Non scade niente e non si perde niente. */
const Conto = ({ fatti, su, che }: { fatti: number; su: number; che: 'giorni' | 'mesi' }): ReactElement => <span className="conto-sfida"><i aria-hidden="true"><b style={{ width: `${(fatti / su) * 100}%` }} /></i><span className="minuto">{fatti >= su ? 'Ci sei: segnala come fatta' : che === 'mesi' ? tn(fatti, 'Un mese su 12', '{1} mesi su 12') : tn(fatti, 'Un giorno su 7', '{1} giorni su 7')}</span></span>;
function FinestraSfida({ s, x, chiudi, parti }: { s: Voce; x: SfidaFatta | undefined; chiudi: () => void; parti: () => void }): ReactElement {
  const [note, setNote] = useState(x?.note ?? ''), [prog, setProg] = useState(x?.progettoId ?? null), salva = async (fatta: boolean): Promise<void> => { try { await metti('sfideFatte', { id: s.id, fatta, quando: Date.now(), progettoId: prog, note }); chiudi(); if (fatta && !x?.fatta) avvisa('Bella. È tra quelle fatte.'); } catch (e) { segnalaErrore(e); } };
  const lascia = async (): Promise<void> => { if (note !== (x?.note ?? '') || prog !== (x?.progettoId ?? null)) await salva(x?.fatta ?? false); else chiudi(); }; // note e progetto non si perdono mai
  return <Finestra titolo={s.titolo} chiudi={() => void lascia()} piede={<>{s.personale && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={() => void prendi('sfide', s.id).then(async (mia) => { if (await eliminaPerOra(`«${s.titolo}» eliminata`, () => butta([{ genere: 'sfida', titolo: s.titolo, via: [{ t: 'sfide', togli: s.id }], righe: mia ? [{ t: 'sfide', metti: mia }] : [] }]), 'sfida')) chiudi(); }).catch((e: unknown) => segnalaErrore(e))}>Elimina</button>}<button type="button" className="p" onClick={() => void salva(!x?.fatta)}>{x?.fatta ? 'Non è ancora fatta' : <><Check size={17} />Segna come fatta</>}</button><button type="button" className="p primo" onClick={() => void lascia().then(parti)}>Comincia</button></>}><div className="colonna"><p>{s.descrizione}</p><CampoProgetto nome="Il progetto con cui l’hai fatta" valore={prog} cambia={setProg} /><Campo nome="Note"><Area value={note} onChange={(e) => setNote(e.target.value)} /></Campo></div></Finestra>;
}
function NuovaSfida({ chiudi }: { chiudi: () => void }): ReactElement {
  const [vuota] = useState<Sfida>(() => ({ id: nuovoId('sfida'), titolo: '', descrizione: '', icona: 'stella', personale: true })), [v, set] = useState(vuota), esci = (): void => void chiudiModulo(vuota, v, chiudi);
  return <Finestra titolo="Una sfida tua" chiudi={esci} piede={<><button type="button" className="p vuoto" onClick={esci}>Annulla</button><button type="button" className="p primo" disabled={!v.titolo.trim()} onClick={() => void metti('sfide', v).then(chiudi).catch((e: unknown) => segnalaErrore(e))}>Aggiungi</button></>}><div className="colonna"><Campo nome="Titolo"><Testo autoFocus value={v.titolo} maxLength={80} onChange={(e) => set({ ...v, titolo: e.target.value })} /></Campo><Campo nome="Che cosa bisogna fare"><Area value={v.descrizione} onChange={(e) => set({ ...v, descrizione: e.target.value })} /></Campo><div className="campo"><span className="nome">Disegno</span><div className="decori">{['stella', 'cuore', 'sole', 'luna', 'fotocamera', 'rondine', 'farfalla', 'gatto', 'faro', 'bicicletta', 'nota', 'tazza'].map((k) => <button key={k} type="button" aria-label={disegno(k)?.nome ?? k} aria-pressed={v.icona === k} onClick={() => set({ ...v, icona: k })}><Disegno chiave={k} lato={30} /></button>)}</div></div></div></Finestra>;
}
