// Collezione: i giochi posseduti, giocati e desiderati. Si parte dalla serie Life is Strange, ma si può aggiungere qualsiasi gioco.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, Download, FileUp, ImagePlus, LayoutGrid, Library, PanelLeft, Plus, SlidersHorizontal, Table2 } from 'lucide-react';
import { componiFile, FILTRI_VUOTI, filtra, filtriAttivi, leggiFile, NOMI_GRUPPI, NOMI_ORDINE, ordina, pianifica, raggruppa, type Filtri, type Gruppi, type Ordine, type PianoImportazione } from '../../dati/collezione.ts';
import { collezioneInCsv, csvInCollezione, type TabellaLetta } from '../../dati/collezione-csv.ts';
import { scrivi, tutti, type Modifica } from '../../dati/db.ts';
import { oggi } from '../../dati/ricordi.ts';
import type { Gioco, RicordoGioco } from '../../dati/tipi-dati.ts';
import { salvaFile } from '../../servizi/salva.ts';
import { serrato } from '../../servizi/serratura.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, Cerca, Finestra, immaginiTra, Invito, Menu, Scelte, Schede, Tendina, Testo } from '../comuni.tsx';
import { PrimaVolta } from '../guide/PrimaVolta.tsx';
import { chiudiParametri, useParametro, usePercorso, useRicordato, vai } from '../percorso.ts';
import { CtxScelta, Seleziona, useScelta } from '../scelta.tsx';
import { cambiaPreferenze, usePreferenze, useStabile, useTelefono } from '../usa.ts';
import { Catalogo } from './Catalogo.tsx';
import { assicuraCatalogo, giocoVuoto, ModuloGioco, useCollezione, type Dati } from './comuni.tsx';
import { copertineCadute, mettiCopertina, portaCopertina, scegliImmagini } from './copertine.ts';
import { Attrezzi, useVistaElenco } from '../vista.tsx';
import { Copertine } from './Copertine.tsx';
import { PaginaGioco } from './Gioco.tsx';
import { InsiemeGiochi } from './Insieme.tsx';
import { LibreriaGiochi } from './LibreriaGiochi.tsx';
import { MieCopertine } from './MieCopertine.tsx';
import { Scaffale } from './Scaffale.tsx';
import { Serie } from './Serie.tsx';
import { Statistiche } from './Statistiche.tsx';
import './collezione.css';
import { linguaApp, t, tn } from '../../nucleo/lingue.ts';

/** Le quattro viste, dalla più guardata alla più minuziosa. */
const VISTE = [{ v: 'griglia', nome: 'Copertine', icona: <LayoutGrid size={18} />, dice: 'Una griglia di copertine grandi' }, { v: 'libreria', nome: 'Libreria', icona: <PanelLeft size={18} />, dice: 'L’elenco e accanto il gioco scelto' }, { v: 'scaffale', nome: 'Scaffale', icona: <Library size={18} />, dice: 'Le scatole sui ripiani, una piattaforma alla volta' }, { v: 'catalogo', nome: 'Catalogo', icona: <Table2 size={18} />, dice: 'Tutti i dati in una tabella, con copie e acquisti' }] as const;
/** La larghezza che le copertine hanno di serie su questo schermo, come --costa-grande: il cursore parte da lì. */
const MISURA = (): number => Math.round(Math.min(264, Math.max(156, innerWidth * 0.165)) / 10) * 10;
/** I filtri restano quando si apre una scheda e si torna indietro. */
let filtriOra: Filtri = FILTRI_VUOTI;
export const impostaFiltri = (f: Partial<Filtri>): void => { filtriOra = { ...FILTRI_VUOTI, ...f }; };

export function Collezione(): ReactElement {
  const p = usePercorso(), d = useCollezione(), sez = p[1] ?? '', [nuovo, setNuovo] = useState<Gioco | null>(null), [piano, setPiano] = useState<{ p: PianoImportazione; scartati: string[] } | null>(null), [tabella, setTabella] = useState<{ testo: string; ricordi: RicordoGioco[] } | null>(null), file = useRef<HTMLInputElement>(null), [mie, setMie] = useState<readonly File[] | null>(null), telefono = useTelefono(), chiede = useParametro('nuovo');
  // Un'immagine trascinata o incollata qui è una copertina, non una scena nuova: se si sa di quale gioco va lì, altrimenti lo si chiede
  const incolla = useStabile((e: ClipboardEvent): void => { const f = immaginiTra(e.clipboardData?.files), q = p[1] ?? ''; if (!f.length || !d || q !== '' || (e.target as HTMLElement).closest?.('input, textarea') || document.querySelector('dialog[open]')) return; e.preventDefault(); const id = document.querySelector<HTMLElement>('[data-gioco]:hover, [data-gioco]:focus-within')?.dataset['gioco'], g = d.giochi.find((x) => x.id === id); if (g && f.length === 1) void mettiCopertina(g, f[0]!); else setMie(f); });
  useEffect(() => { document.addEventListener('paste', incolla); return () => document.removeEventListener('paste', incolla); }, [incolla]);
  useEffect(() => { void assicuraCatalogo().catch((e: unknown) => segnalaErrore(e)); }, []);
  // «Un gioco» dal pulsante «+»: il modulo è già aperto
  const prima = d?.franchise[0]?.id; useEffect(() => { if (!chiede || !prima) return; setNuovo(giocoVuoto(filtriOra.franchise || prima)); chiudiParametri(); }, [chiede, prima]);
  if (!d) return <Attesa />;
  if (sez === 'gioco' && p[2]) return <PaginaGioco key={p[2]} id={p[2]} d={d} />;
  const esporta = async (): Promise<void> => { try { const senza = serrato(), r = await salvaFile(new Blob([JSON.stringify(componiFile(d.franchise, d.giochi, d.copie, senza ? [] : await tutti('ricordiGioco')), null, 1)], { type: 'application/json' }), `Collezione_Life_is_Framed_${oggi()}.json`); avvisa(senza ? t('Collezione salvata in {1}, senza i ricordi di gioco: il Diario è chiuso.', r.dove) : `Collezione salvata in ${r.dove}`, senza ? { dura: 9000 } : {}); } catch (e) { segnalaErrore(e); } };
  const esportaTabella = async (): Promise<void> => { try { const r = await salvaFile(new Blob([collezioneInCsv(d, linguaApp() === 'en' ? ',' : ';')], { type: 'text/csv' }), `Collezione_Life_is_Framed_${oggi()}.csv`); avvisa(`Tabella salvata in ${r.dove}`); } catch (e) { segnalaErrore(e); } };
  const apri = async (f: File): Promise<void> => { try { if (f.size > 5e7) throw new Error('Il file è troppo grande per essere una collezione.'); if (/\.(csv|tsv|txt)$/i.test(f.name) || f.type === 'text/csv') { const testo = await f.text(); csvInCollezione(testo, d, 'x'); setTabella({ testo, ricordi: await tutti('ricordiGioco') }); return; } let x: unknown; try { x = JSON.parse(await f.text()); } catch { throw new Error('Il file non è leggibile: non è una collezione esportata da qui.'); } const l = leggiFile(x); setPiano({ p: pianifica(l.file, { ...d, ricordi: await tutti('ricordiGioco') }), scartati: l.scartati }); } catch (e) { segnalaErrore(e); } };
  const serie = d.franchise.length ? d.franchise : null;
  return (
    <div className="pagina-area collezione" onDragOver={(e) => { if (!sez && portaCopertina(e.dataTransfer)) e.preventDefault(); }} onDrop={(e) => { if (sez || e.defaultPrevented || !portaCopertina(e.dataTransfer)) return; e.preventDefault(); const f = copertineCadute(e.dataTransfer); if (f.length) setMie(f); }}>
      <header className="testata"><div><h1>Collezione</h1><p>Quello che possiedi e quello che hai giocato: due cose diverse, segnate separatamente.</p></div>
        <div className="azioni"><Menu etichetta="Importa ed esporta" className="p" voci={[{ nome: 'Esporta la collezione', icona: <Download size={16} />, fai: () => void esporta() }, { nome: 'Esporta come tabella (CSV)', icona: <Download size={16} />, fai: () => void esportaTabella() }, null, { nome: 'Importa una collezione o una tabella', icona: <FileUp size={16} />, fai: () => file.current?.click() }]}><FileUp size={17} /><span className="nome-file">File</span></Menu><button type="button" className="p" title="Scegli tutte insieme le immagini delle tue copertine: ognuna trova il suo gioco dal nome" onClick={() => scegliImmagini(setMie, true)}><ImagePlus size={17} />Le tue copertine</button><button type="button" className="p primo" aria-label="Aggiungi un gioco" disabled={!serie} onClick={() => setNuovo(giocoVuoto(filtriOra.franchise || serie![0]!.id))}><Plus size={18} />{telefono ? 'Aggiungi' : 'Aggiungi un gioco'}</button></div></header>
      <input ref={file} type="file" accept="application/json,.json,text/csv,.csv,.tsv" hidden aria-label="File della collezione" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apri(f); }} />
      <Schede etichetta="Sezioni della collezione" base="collezione" voci={[['', 'Giochi'], ['statistiche', 'Statistiche'], ['serie', 'Serie']]} attiva={sez} />
      {sez === 'statistiche' ? <Statistiche d={d} /> : sez === 'serie' ? <Serie d={d} /> : <Elenco d={d} nuovo={() => setNuovo(giocoVuoto(filtriOra.franchise || d.franchise[0]?.id || ''))} />}
      {nuovo && <ModuloGioco iniziale={nuovo} nuovo d={d} chiudi={() => setNuovo(null)} dopo={(g) => vai(`/collezione/gioco/${g.id}`)} />}
      {piano && <Importa {...piano} chiudi={() => setPiano(null)} />}
      {mie && <MieCopertine file={mie} d={d} chiudi={() => setMie(null)} />}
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
  const [f, setF] = useState(filtriOra), [altri, setAltri] = useRicordato('collezione-altri', false), scelta = useScelta(), { attiva: inSelezione } = scelta, elenco = useVistaElenco('collezione', false), { vistaCollezione: vista, ordineCollezione: o, gruppiCollezione: per, latoCopertine: lato } = usePreferenze(), telefono = useTelefono(), su = (x: Partial<Filtri>): void => { const n = { ...f, ...x }; filtriOra = n; setF(n); }, l = useMemo(() => ordina(filtra(d.giochi, d.copie, f), d.copie, o.per, o.crescente), [d, f, o]), quanti = filtriAttivi(f);
  const acceso = (x: Partial<Filtri>): boolean => (Object.keys(x) as (keyof Filtri)[]).every((k) => f[k] === x[k]), piattaforme = [...new Set([...d.copie.map((c) => c.piattaforma), ...d.giochi.flatMap((g) => g.piattaforme)])].filter(Boolean).sort((a, b) => a.localeCompare(b, linguaApp())), edizioni = [...new Set(d.copie.map((c) => c.edizione).filter(Boolean))], categorie = [...new Set(d.giochi.flatMap((g) => g.categorie))];
  // Un gruppo solo non ha bisogno del titolo; la Libreria senza serie da dividere si divide per partita, come un elenco di cose da fare
  const gruppi = useMemo(() => { const q = raggruppa(l, per, d.copie, d.franchise); return q.length > 1 ? q : vista === 'libreria' && per === 'serie' ? raggruppa(l, 'stato', d.copie, d.franchise) : [{ chiave: 'tutti', nome: '', l }]; }, [l, per, d, vista]);
  const ordinaPer = (k: Ordine): void => cambiaPreferenze({ ordineCollezione: o.per === k ? { ...o, crescente: !o.crescente } : { per: k, crescente: k === 'titolo' || k === 'uscita' } });
  const togliFiltri = (): void => su({ ...FILTRI_VUOTI, testo: f.testo });
  /** Sul computer le scelte rapide stanno in fila sotto la ricerca; sul telefono, con tutto il resto, dietro «Filtri». */
  const rapidi = <div className="gettoni">{RAPIDI.map((r) => <button key={r.nome} type="button" className="gettone" aria-pressed={acceso(r.f)} onClick={() => su(acceso(r.f) ? Object.fromEntries((Object.keys(r.f) as (keyof Filtri)[]).map((k) => [k, FILTRI_VUOTI[k]])) : r.f)}>{r.nome}</button>)}</div>;
  const campi = (
      <div className="filtri" role="group" aria-label="Altri filtri">
        <Campo nome="Possesso"><Tendina valore={f.possesso} voci={{ '': 'Tutti', posseduti: 'Posseduti', 'non-posseduti': 'Non posseduti' }} cambia={(possesso) => su({ possesso })} /></Campo>
        <Campo nome="Partita"><Tendina valore={f.stato} voci={{ '': 'Tutte', giocati: 'Giocati', completati: 'Completati', 'in-corso': 'In corso', 'non-iniziati': 'Non iniziati', 'in-pausa': 'In pausa', abbandonati: 'Abbandonati' }} cambia={(stato) => su({ stato })} /></Campo>
        <Campo nome="Formato"><Tendina valore={f.formato} voci={{ '': 'Tutti', fisico: 'Fisico', digitale: 'Digitale' }} cambia={(formato) => su({ formato })} /></Campo>
        <Campo nome="Piattaforma"><Tendina valore={f.piattaforma} voci={[{ v: '', nome: 'Tutte' }, ...piattaforme.map((x) => ({ v: x, nome: x }))]} cambia={(piattaforma) => su({ piattaforma })} /></Campo>
        <Campo nome="Edizione"><Tendina valore={f.edizione} voci={[{ v: '', nome: 'Tutte' }, ...edizioni.map((x) => ({ v: x, nome: x }))]} cambia={(edizione) => su({ edizione })} /></Campo>
        <Campo nome="Voto minimo"><Tendina valore={String(f.voto)} voci={[{ v: '0', nome: 'Qualsiasi' }, ...[1, 2, 3, 4, 5].map((n) => ({ v: String(n), nome: n === 5 ? '5 stelle' : `Da ${n}` }))]} cambia={(v) => su({ voto: Number(v) })} /></Campo>
        <Campo nome="Serie"><Tendina valore={f.franchise} voci={[{ v: '', nome: 'Tutte' }, ...d.franchise.map((x) => ({ v: x.id, nome: x.nome }))]} cambia={(franchise) => su({ franchise })} /></Campo>
        {categorie.length > 0 && <Campo nome="Categoria"><Tendina valore={f.categoria} voci={[{ v: '', nome: 'Tutte' }, ...categorie.map((x) => ({ v: x, nome: x }))]} cambia={(categoria) => su({ categoria })} /></Campo>}
      </div>
  );
  return (
    <CtxScelta value={scelta}>
      {vista === 'griglia' && !d.giochi.some((g) => g.copertina) && <PrimaVolta chiave={telefono ? 'copertine-tocco' : 'copertine'} />}
      <Attrezzi cerca={<Cerca valore={f.testo} cambia={(testo) => su({ testo })} segnaposto="Cerca un gioco" />} accesi={quanti} azzera={togliFiltri} fine={l.length > 0 && <Seleziona s={scelta} />}>
        {telefono ? rapidi : <button type="button" className="p" aria-expanded={altri} onClick={() => setAltri(!altri)}><SlidersHorizontal size={17} />Filtri{quanti > 0 && <b className="conta">{quanti}</b>}</button>}
        <span className="riga spinge"><select className="testo ordine" aria-label="Ordina per" value={o.per} onChange={(e) => { const per = e.target.value as Ordine; cambiaPreferenze({ ordineCollezione: { per, crescente: per === 'titolo' || per === 'uscita' } }); }}>{(Object.keys(NOMI_ORDINE) as Ordine[]).map((k) => <option key={k} value={k}>{NOMI_ORDINE[k]}</option>)}</select>
          <button type="button" className="pi" aria-label={o.crescente ? 'Ordine crescente: inverti' : 'Ordine decrescente: inverti'} title="Inverti l’ordine" onClick={() => cambiaPreferenze({ ordineCollezione: { ...o, crescente: !o.crescente } })}>{o.crescente ? <ArrowUp size={18} /> : <ArrowDown size={18} />}</button>
          {vista !== 'scaffale' && <select className="testo ordine" aria-label="Dividi i giochi" value={per} onChange={(e) => cambiaPreferenze({ gruppiCollezione: e.target.value as Gruppi })}>{(Object.keys(NOMI_GRUPPI) as Gruppi[]).map((k) => <option key={k} value={k}>{NOMI_GRUPPI[k]}</option>)}</select>}
          <Scelte etichetta="Vista" valore={vista} voci={VISTE.map((x) => ({ v: x.v, nome: <>{x.icona}<span className="nome-vista">{x.nome}</span></>, titolo: x.nome }))} cambia={(v) => cambiaPreferenze({ vistaCollezione: v })} /></span>
        {telefono && vista === 'griglia' && elenco.comando}{telefono && campi}
      </Attrezzi>
      {!telefono && <div className="riga capo rapidi">{rapidi}{quanti > 0 && <button type="button" className="link" onClick={togliFiltri}>Togli i filtri</button>}</div>}
      {altri && !telefono && campi}
      <div className="riga quanti"><p className="minuto" role="status">{l.length === d.giochi.length ? tn(l.length, '{1} gioco', '{1} giochi') : t('{1} di {2}', l.length, d.giochi.length)}</p>{vista === 'griglia' && !telefono && l.length > 0 && <label className="lato-copertine"><span>Grandezza</span><input type="range" min={130} max={360} step={10} value={lato || MISURA()} aria-label="Grandezza delle copertine" title="Doppio clic per tornare alla misura di serie" onChange={(e) => cambiaPreferenze({ latoCopertine: Number(e.target.value) })} onDoubleClick={() => cambiaPreferenze({ latoCopertine: 0 })} /></label>}</div>
      {!l.length ? <Invito disegno={d.giochi.length ? 'lente' : 'joypad'} titolo={d.giochi.length ? 'Nessun gioco così' : 'Lo scaffale è vuoto'} azioni={d.giochi.length ? <button type="button" className="p" onClick={() => su(FILTRI_VUOTI)}>Mostrali tutti</button> : <button type="button" className="p primo" onClick={nuovo}>Aggiungi il primo gioco</button>} />
        : <div ref={elenco.griglia.ref} className={`vista-giochi${inSelezione ? ' scegliendo' : ''}`} {...scelta.premi}>{vista === 'libreria' ? <LibreriaGiochi gruppi={gruppi} d={d} /> : vista === 'scaffale' ? <Scaffale l={l} d={d} /> : vista === 'catalogo' ? <Catalogo gruppi={gruppi} d={d} o={o} ordina={ordinaPer} />
          : <Copertine gruppi={gruppi} d={d} lato={lato} colonne={elenco.griglia['data-colonne']} />}</div>}
      <InsiemeGiochi s={scelta} l={l} d={d} />
    </CtxScelta>
  );
}
