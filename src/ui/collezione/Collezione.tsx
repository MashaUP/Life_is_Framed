// Collezione: i giochi posseduti, giocati e desiderati. Si parte dalla serie Life is Strange, ma si può aggiungere qualsiasi gioco.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Download, FileUp, Heart, LayoutGrid, Library, List, MoreHorizontal, Pencil, Plus, Rows3, SlidersHorizontal, Trash2 } from 'lucide-react';
import { componiFile, FILTRI_VUOTI, filtra, filtriAttivi, leggiFile, NOMI_ORDINE, NOMI_POSSESSO, NOMI_STATO, ordina, pianifica, possesso, type Filtri, type Ordine, type PianoImportazione } from '../../dati/collezione.ts';
import { collezioneInCsv, csvInCollezione, type TabellaLetta } from '../../dati/collezione-csv.ts';
import { metti, scrivi, tutti, type Modifica } from '../../dati/db.ts';
import { oggi } from '../../dati/ricordi.ts';
import type { Copia, Gioco, RicordoGioco } from '../../dati/tipi-dati.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, Cerca, Finestra, Invito, Menu, Scelte, Schede, Stelle, Tendina, Testo } from '../comuni.tsx';
import { usePercorso, vai } from '../percorso.ts';
import { cambiaPreferenze, usePreferenze } from '../usa.ts';
import { anno, assicuraCatalogo, copiaPer, Copertina, descriviCopia, dettagliCopia, duplicaGioco, eliminaGioco, giocoVuoto, inBreve, ModuloCopia, ModuloGioco, segnaStato, useCollezione, type Dati } from './comuni.tsx';
import { PaginaGioco } from './Gioco.tsx';
import { Scaffale } from './Scaffale.tsx';
import { Serie } from './Serie.tsx';
import { Statistiche } from './Statistiche.tsx';
import './collezione.css';
import { linguaApp, t, tn } from '../../nucleo/lingue.ts';

/** I filtri restano quando si apre una scheda e si torna indietro. */
let filtriOra: Filtri = FILTRI_VUOTI;
export const impostaFiltri = (f: Partial<Filtri>): void => { filtriOra = { ...FILTRI_VUOTI, ...f }; };

export function Collezione(): ReactElement {
  const p = usePercorso(), d = useCollezione(), sez = p[1] ?? '', [nuovo, setNuovo] = useState<Gioco | null>(null), [piano, setPiano] = useState<{ p: PianoImportazione; scartati: string[] } | null>(null), [tabella, setTabella] = useState<{ testo: string; ricordi: RicordoGioco[] } | null>(null), file = useRef<HTMLInputElement>(null);
  useEffect(() => { void assicuraCatalogo().catch((e: unknown) => segnalaErrore(e)); }, []);
  if (!d) return <Attesa />;
  if (sez === 'gioco' && p[2]) return <PaginaGioco key={p[2]} id={p[2]} d={d} />;
  const esporta = async (): Promise<void> => { try { const r = await salvaFile(new Blob([JSON.stringify(componiFile(d.franchise, d.giochi, d.copie, await tutti('ricordiGioco')), null, 1)], { type: 'application/json' }), `Collezione_Life_is_Framed_${oggi()}.json`); avvisa(`Collezione salvata in ${r.dove}`); } catch (e) { segnalaErrore(e); } };
  const esportaTabella = async (): Promise<void> => { try { const r = await salvaFile(new Blob([collezioneInCsv(d, linguaApp() === 'en' ? ',' : ';')], { type: 'text/csv' }), `Collezione_Life_is_Framed_${oggi()}.csv`); avvisa(`Tabella salvata in ${r.dove}`); } catch (e) { segnalaErrore(e); } };
  const apri = async (f: File): Promise<void> => { try { if (f.size > 5e7) throw new Error('Il file è troppo grande per essere una collezione.'); if (/\.(csv|tsv|txt)$/i.test(f.name) || f.type === 'text/csv') { const testo = await f.text(); csvInCollezione(testo, d, 'x'); setTabella({ testo, ricordi: await tutti('ricordiGioco') }); return; } let x: unknown; try { x = JSON.parse(await f.text()); } catch { throw new Error('Il file non è leggibile: non è una collezione esportata da qui.'); } const l = leggiFile(x); setPiano({ p: pianifica(l.file, { ...d, ricordi: await tutti('ricordiGioco') }), scartati: l.scartati }); } catch (e) { segnalaErrore(e); } };
  const serie = d.franchise.length ? d.franchise : null;
  return (
    <div className="pagina-area collezione">
      <header className="testata"><div><h1>Collezione</h1><p>Quello che possiedi e quello che hai giocato: due cose diverse, segnate separatamente.</p></div>
        <div className="azioni"><Menu etichetta="Importa ed esporta" className="p" voci={[{ nome: 'Esporta la collezione', icona: <Download size={16} />, fai: () => void esporta() }, { nome: 'Esporta come tabella (CSV)', icona: <Download size={16} />, fai: () => void esportaTabella() }, null, { nome: 'Importa una collezione o una tabella', icona: <FileUp size={16} />, fai: () => file.current?.click() }]}><FileUp size={17} />File</Menu><button type="button" className="p primo" disabled={!serie} onClick={() => setNuovo(giocoVuoto(filtriOra.franchise || serie![0]!.id))}><Plus size={18} />Aggiungi un gioco</button></div></header>
      <input ref={file} type="file" accept="application/json,.json,text/csv,.csv,.tsv" hidden aria-label="File della collezione" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apri(f); }} />
      <Schede etichetta="Sezioni della collezione" base="collezione" voci={[['', 'Giochi'], ['statistiche', 'Statistiche'], ['serie', 'Serie']]} attiva={sez} />
      {sez === 'statistiche' ? <Statistiche d={d} /> : sez === 'serie' ? <Serie d={d} /> : <Elenco d={d} nuovo={() => setNuovo(giocoVuoto(filtriOra.franchise || d.franchise[0]?.id || ''))} />}
      {nuovo && <ModuloGioco iniziale={nuovo} nuovo d={d} chiudi={() => setNuovo(null)} dopo={(g) => vai(`/collezione/gioco/${g.id}`)} />}
      {piano && <Importa {...piano} chiudi={() => setPiano(null)} />}
      {tabella && <ImportaTabella {...tabella} d={d} chiudi={() => setTabella(null)} />}
    </div>
  );
}

/** Una tabella può venire da ovunque: prima si dice che cosa si è capito, poi si importa come una collezione. */
function ImportaTabella({ testo, ricordi, d, chiudi }: { testo: string; ricordi: readonly RicordoGioco[]; d: Dati; chiudi: () => void }): ReactElement {
  const [serie, setSerie] = useState(''), base = serie.trim() || t('Altri giochi'), letta = useMemo((): TabellaLetta => csvInCollezione(testo, d, base), [testo, d, base]), p = useMemo(() => pianifica(letta.file, { ...d, ricordi }), [letta, d, ricordi]);
  return <Importa p={p} scartati={letta.senzaTitolo ? [tn(letta.senzaTitolo, 'Una riga senza titolo', '{1} righe senza titolo')] : []} chiudi={chiudi} testa={<>
    <p>{t('{1}. Ho riconosciuto queste colonne:', tn(letta.righe, 'Una riga', '{1} righe'))} {letta.colonne.map((c) => c.nel).join(', ')}.</p>
    {letta.ignote.length > 0 && <p className="tenue">{t('Queste non le conosco, e restano fuori: {1}.', letta.ignote.slice(0, 12).join(', '))}</p>}
    {letta.senzaSerie > 0 && <Campo nome={tn(letta.senzaSerie, 'Un gioco non dice di che serie è. Dove lo metto?', '{1} giochi non dicono di che serie sono. Dove li metto?')}><Testo value={serie} list="serie-csv" maxLength={120} placeholder="Altri giochi" onChange={(e) => setSerie(e.target.value)} /><datalist id="serie-csv">{d.franchise.map((f) => <option key={f.id} value={f.nome} />)}</datalist></Campo>}
  </>} fine="Le schede che hai già si completano: una cella vuota non cancella niente." />;
}

function Importa({ p, scartati, chiudi, testa, fine }: { p: PianoImportazione; scartati: string[]; chiudi: () => void; testa?: ReactElement; fine?: string }): ReactElement {
  const niente = !p.giochi.length && !p.copie.length && !p.ricordi.length && !p.franchise.length, righe: [number, string][] = [[p.nuovi, tn(p.nuovi, '{1} gioco nuovo', '{1} giochi nuovi')], [p.uniti, tn(p.uniti, '{1} scheda più recente della tua, da aggiornare', '{1} schede più recenti delle tue, da aggiornare')], [p.copie.length, tn(p.copie.length, '{1} copia nuova', '{1} copie nuove')], [p.copieDoppie, tn(p.copieDoppie, '{1} copia che hai già, saltata', '{1} copie che hai già, saltate')], [p.ricordi.length, tn(p.ricordi.length, '{1} ricordo', '{1} ricordi')], [p.franchise.length, tn(p.franchise.length, '{1} serie nuova', '{1} serie nuove')]];
  const applica = async (): Promise<void> => { try { await scrivi([...p.franchise.map((x): Modifica => ({ t: 'franchise', metti: x })), ...p.giochi.map((x): Modifica => ({ t: 'giochi', metti: x })), ...p.copie.map((x): Modifica => ({ t: 'copie', metti: x })), ...p.ricordi.map((x): Modifica => ({ t: 'ricordiGioco', metti: x }))]); chiudi(); avvisa('Collezione importata'); } catch (e) { segnalaErrore(e); } };
  return <Finestra titolo="Importa la collezione" nome="importa-collezione" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={niente} onClick={() => void applica()}>Importa</button></>}><div className="colonna">{testa}{niente ? <p>Nel file non c’è niente che tu non abbia già.</p> : <ul className="lista-semplice">{righe.filter((r) => r[0] > 0).map(([, che]) => <li key={che}>{che}</li>)}</ul>}{scartati.length > 0 && <details><summary>{scartati.length === 1 ? 'Una riga del file non era valida' : `${scartati.length} righe del file non erano valide`}</summary><ul className="minuto">{scartati.slice(0, 30).map((s, i) => <li key={i}>{s}</li>)}</ul></details>}<p className="tenue">{fine ?? 'Nel file ci sono solo i dati. Copertine e foto viaggiano con il backup completo, nelle Impostazioni.'}</p></div></Finestra>;
}

// ── Elenco ──────────────────────────────────────────────────────────────────────────────────────────────────

const RAPIDI: { nome: string; f: Partial<Filtri> }[] = [{ nome: 'Posseduti', f: { possesso: 'posseduti' } }, { nome: 'Giocati', f: { stato: 'giocati' } }, { nome: 'Completati', f: { stato: 'completati' } }, { nome: 'In corso', f: { stato: 'in-corso' } }, { nome: 'Desideri', f: { desideri: true } }, { nome: 'Da giocare', f: { daGiocare: true } }];
function Elenco({ d, nuovo }: { d: Dati; nuovo: () => void }): ReactElement {
  const [f, setF] = useState(filtriOra), [altri, setAltri] = useState(false), { vistaCollezione: vista, ordineCollezione: o } = usePreferenze(), su = (x: Partial<Filtri>): void => { const n = { ...f, ...x }; filtriOra = n; setF(n); }, l = useMemo(() => ordina(filtra(d.giochi, d.copie, f), d.copie, o.per, o.crescente), [d, f, o]), quanti = filtriAttivi(f);
  const acceso = (x: Partial<Filtri>): boolean => (Object.keys(x) as (keyof Filtri)[]).every((k) => f[k] === x[k]), piattaforme = [...new Set([...d.copie.map((c) => c.piattaforma), ...d.giochi.flatMap((g) => g.piattaforme)])].filter(Boolean).sort((a, b) => a.localeCompare(b, linguaApp())), edizioni = [...new Set(d.copie.map((c) => c.edizione).filter(Boolean))], categorie = [...new Set(d.giochi.flatMap((g) => g.categorie))];
  const serie = d.franchise.length > 1 && !f.franchise && o.per === 'uscita' ? d.franchise.map((x) => ({ x, l: l.filter((g) => g.franchiseId === x.id) })).filter((x) => x.l.length) : [{ x: null, l }];
  return (
    <>
      <div className="attrezzi">
        <Cerca valore={f.testo} cambia={(testo) => su({ testo })} segnaposto="Cerca un gioco" />
        <button type="button" className="p" aria-expanded={altri} onClick={() => setAltri(!altri)}><SlidersHorizontal size={17} />Filtri{quanti > 0 && <b className="conta">{quanti}</b>}</button>
        <span className="riga spinge"><select className="testo ordine" aria-label="Ordina per" value={o.per} onChange={(e) => { const per = e.target.value as Ordine; cambiaPreferenze({ ordineCollezione: { per, crescente: per === 'titolo' || per === 'uscita' } }); }}>{(Object.keys(NOMI_ORDINE) as Ordine[]).map((k) => <option key={k} value={k}>{NOMI_ORDINE[k]}</option>)}</select>
          <button type="button" className="pi" aria-label={o.crescente ? 'Ordine crescente: inverti' : 'Ordine decrescente: inverti'} title="Inverti l’ordine" onClick={() => cambiaPreferenze({ ordineCollezione: { ...o, crescente: !o.crescente } })}>{o.crescente ? <ArrowUp size={18} /> : <ArrowDown size={18} />}</button>
          <Scelte etichetta="Vista" valore={vista} voci={[{ v: 'griglia', nome: <LayoutGrid size={18} />, titolo: 'Griglia' }, { v: 'elenco', nome: <List size={18} />, titolo: 'Elenco' }, { v: 'dettagli', nome: <Rows3 size={18} />, titolo: 'Dettagli' }, { v: 'scaffale', nome: <Library size={18} />, titolo: 'Scaffale' }]} cambia={(v) => cambiaPreferenze({ vistaCollezione: v })} /></span>
      </div>
      <div className="gettoni rapidi">{RAPIDI.map((r) => <button key={r.nome} type="button" className="gettone" aria-pressed={acceso(r.f)} onClick={() => su(acceso(r.f) ? Object.fromEntries((Object.keys(r.f) as (keyof Filtri)[]).map((k) => [k, FILTRI_VUOTI[k]])) : r.f)}>{r.nome}</button>)}{quanti > 0 && <button type="button" className="link" onClick={() => su({ ...FILTRI_VUOTI, testo: f.testo })}>Togli i filtri</button>}</div>
      {altri && <div className="filtri" role="group" aria-label="Altri filtri">
        <Campo nome="Possesso"><Tendina valore={f.possesso} voci={{ '': 'Tutti', posseduti: 'Posseduti', 'non-posseduti': 'Non posseduti' }} cambia={(possesso) => su({ possesso })} /></Campo>
        <Campo nome="Partita"><Tendina valore={f.stato} voci={{ '': 'Tutte', giocati: 'Giocati', completati: 'Completati', 'in-corso': 'In corso', 'non-iniziati': 'Non iniziati', 'in-pausa': 'In pausa', abbandonati: 'Abbandonati' }} cambia={(stato) => su({ stato })} /></Campo>
        <Campo nome="Formato"><Tendina valore={f.formato} voci={{ '': 'Tutti', fisico: 'Fisico', digitale: 'Digitale' }} cambia={(formato) => su({ formato })} /></Campo>
        <Campo nome="Piattaforma"><Tendina valore={f.piattaforma} voci={[{ v: '', nome: 'Tutte' }, ...piattaforme.map((x) => ({ v: x, nome: x }))]} cambia={(piattaforma) => su({ piattaforma })} /></Campo>
        <Campo nome="Edizione"><Tendina valore={f.edizione} voci={[{ v: '', nome: 'Tutte' }, ...edizioni.map((x) => ({ v: x, nome: x }))]} cambia={(edizione) => su({ edizione })} /></Campo>
        <Campo nome="Voto minimo"><Tendina valore={String(f.voto)} voci={[{ v: '0', nome: 'Qualsiasi' }, ...[1, 2, 3, 4, 5].map((n) => ({ v: String(n), nome: n === 5 ? '5 stelle' : `Da ${n}` }))]} cambia={(v) => su({ voto: Number(v) })} /></Campo>
        <Campo nome="Serie"><Tendina valore={f.franchise} voci={[{ v: '', nome: 'Tutte' }, ...d.franchise.map((x) => ({ v: x.id, nome: x.nome }))]} cambia={(franchise) => su({ franchise })} /></Campo>
        {categorie.length > 0 && <Campo nome="Categoria"><Tendina valore={f.categoria} voci={[{ v: '', nome: 'Tutte' }, ...categorie.map((x) => ({ v: x, nome: x }))]} cambia={(categoria) => su({ categoria })} /></Campo>}
      </div>}
      <p className="minuto quanti" role="status">{l.length === d.giochi.length ? tn(l.length, '{1} gioco', '{1} giochi') : t('{1} di {2}', l.length, d.giochi.length)}</p>
      {!l.length ? <Invito disegno={d.giochi.length ? 'lente' : 'joypad'} titolo={d.giochi.length ? 'Nessun gioco così' : 'Lo scaffale è vuoto'} azioni={d.giochi.length ? <button type="button" className="p" onClick={() => su(FILTRI_VUOTI)}>Mostrali tutti</button> : <button type="button" className="p primo" onClick={nuovo}>Aggiungi il primo gioco</button>} />
        : serie.map(({ x, l: q }) => <section key={x?.id ?? 'tutti'} className="scaffale">{x && <h2 className="titolo-serie"><i style={{ background: x.colore }} />{x.nome}</h2>}{vista === 'griglia' ? <ul className="griglia-giochi">{q.map((g) => <Tessera key={g.id} g={g} copie={d.per.get(g.id) ?? []} d={d} />)}</ul> : vista === 'elenco' ? <Tabella l={q} d={d} /> : vista === 'scaffale' ? <Scaffale l={q} d={d} /> : <ul className="giochi-dettagli">{q.map((g) => <Dettaglio key={g.id} g={g} copie={d.per.get(g.id) ?? []} d={d} />)}</ul>}</section>)}
    </>
  );
}

function AzioniGioco({ g, d }: { g: Gioco; d: Dati }): ReactElement {
  const [apri, set] = useState<'copia' | 'scheda' | null>(null), desidera = (): void => void metti('giochi', { ...g, desiderato: !g.desiderato, modificato: Date.now() }).catch((e: unknown) => segnalaErrore(e));
  return <><Menu etichetta={`Azioni su «${g.titolo}»`} voci={[{ nome: 'Ne ho una copia', icona: <Plus size={16} />, fai: () => set('copia') }, { nome: g.desiderato ? 'Togli dai desideri' : 'Metti nei desideri', icona: <Heart size={16} />, fai: desidera }, null, ...(['in-corso', 'giocato', 'completato'] as const).map((s) => ({ nome: `Segna: ${NOMI_STATO[s].toLowerCase()}`, icona: <Check size={16} style={{ opacity: g.progresso.stato === s ? 1 : 0.25 }} />, fai: () => void segnaStato(g, s) })), null, { nome: 'Modifica la scheda', icona: <Pencil size={16} />, fai: () => set('scheda') }, { nome: 'Duplica', icona: <Copy size={16} />, fai: () => void duplicaGioco(g).catch((e: unknown) => segnalaErrore(e)) }, { nome: 'Elimina', icona: <Trash2 size={16} />, pericolo: true, fai: () => void eliminaGioco(g).catch((e: unknown) => segnalaErrore(e)) }]}><MoreHorizontal size={18} /></Menu>
    {apri === 'copia' && <ModuloCopia iniziale={copiaPer(g)} nuovo titolo={g.titolo} piattaforme={g.piattaforme} chiudi={() => set(null)} />}{apri === 'scheda' && <ModuloGioco iniziale={g} nuovo={false} d={d} chiudi={() => set(null)} />}</>;
}

function Tessera({ g, copie, d }: { g: Gioco; copie: readonly Copia[]; d: Dati }): ReactElement {
  const s = g.progresso.stato, fatto = s === 'completato' || s === 'completato-100', ho = copie.length > 0;
  return <li className="tessera-gioco"><a href={`#/collezione/gioco/${g.id}`} aria-label={`${g.titolo}, ${anno(g)}. ${inBreve(g, copie)}`}><Copertina g={g} />{fatto && <span className="timbro"><Check size={15} strokeWidth={3} /></span>}</a><div className="sotto"><div><strong>{g.titolo}</strong><span className="minuto">{anno(g)}</span></div><AzioniGioco g={g} d={d} /></div><span className="minuto stato-gioco"><i className={ho ? 'ho' : g.desiderato ? 'voglio' : ''} />{ho || g.desiderato ? NOMI_POSSESSO[possesso(g, copie)] : 'Non posseduto'}</span><span className="minuto">{NOMI_STATO[s]}</span>{g.voto > 0 && <Stelle valore={g.voto} lato={14} />}</li>;
}

function Tabella({ l, d }: { l: readonly Gioco[]; d: Dati }): ReactElement {
  return <table className="tabella-giochi"><thead><tr><th>Titolo</th><th>Uscita</th><th>Possesso</th><th>Partita</th><th>Voto</th><th><span className="nascosto">Azioni</span></th></tr></thead><tbody>{l.map((g) => { const c = d.per.get(g.id) ?? []; return <tr key={g.id}><td><a href={`#/collezione/gioco/${g.id}`}><Copertina g={g} className="mini" /><span><strong>{g.titolo}</strong><span className="minuto">{(c.length ? [...new Set(c.map((x) => x.piattaforma))] : g.piattaforme).slice(0, 3).join(', ')}{!c.length && g.piattaforme.length > 3 ? '…' : ''}</span></span></a></td><td>{anno(g)}</td><td>{NOMI_POSSESSO[possesso(g, c)]}</td><td>{NOMI_STATO[g.progresso.stato]}</td><td>{g.voto > 0 ? <Stelle valore={g.voto} lato={14} /> : <span className="tenue">–</span>}</td><td><AzioniGioco g={g} d={d} /></td></tr>; })}</tbody></table>;
}

function Dettaglio({ g, copie, d }: { g: Gioco; copie: readonly Copia[]; d: Dati }): ReactElement {
  return <li><a href={`#/collezione/gioco/${g.id}`} aria-label={g.titolo}><Copertina g={g} /></a><div className="colonna"><div className="riga"><h3><a href={`#/collezione/gioco/${g.id}`}>{g.titolo}</a></h3><span className="spinge"><AzioniGioco g={g} d={d} /></span></div><p className="minuto">{anno(g)}{g.sviluppatore ? `, ${g.sviluppatore}` : ''}</p><p className="tenue descrizione">{t(g.descrizione)}</p><dl><div><dt>Partita</dt><dd>{NOMI_STATO[g.progresso.stato]}</dd></div><div><dt>Copie</dt><dd>{copie.length ? copie.map((c) => <span key={c.id}>{descriviCopia(c)}{dettagliCopia(c) ? ` (${dettagliCopia(c)})` : ''}</span>) : NOMI_POSSESSO[possesso(g, copie)]}</dd></div>{g.voto > 0 && <div><dt>Voto</dt><dd><Stelle valore={g.voto} lato={15} /></dd></div>}</dl></div></li>;
}
