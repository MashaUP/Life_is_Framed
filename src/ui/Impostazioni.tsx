// Impostazioni: preferenze, scorciatoie, dati e backup, informazioni. Ogni voce ha effetto subito.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { ClipboardCopy, Download, FileUp, FolderSync, HardDriveDownload, ListChecks, RefreshCw, RotateCcw, ShieldCheck, Smartphone, Trash2, X } from 'lucide-react';
import { controllaArchivio, leggiBackup, NOMI_DATI, type Anteprima, type Controllo, type Parte } from '../dati/backup.ts';
import { ascolta, rendiPersistente, spazio, svuotaTutto, togli, type NomeTabella, type Spazio } from '../dati/db.ts';
import { dimentica, dimenticaTutto, leggiNomi, type NomeImparato } from '../ai/impara.ts';
import { eliminaInsieme, pulisciRisorse } from '../dati/progetti.ts';
import { fornitori } from '../ai/fornitori.ts';
import { NOMI_LINGUE } from '../modelli/azioni.ts';
import { TEMI } from '../modelli/temi.ts';
import { VERSIONE } from '../servizi/aggiornamenti.ts';
import { cartellaPossibile, chiamaDispositivo, collega, nonPiu, quandoCambiaCartella, riprendi, scegliCartella, scollega, sincronizza, statoCartella, tieniLo, togliDispositivo, type Eliminata } from '../servizi/cartella.ts';
import { report } from '../servizi/diagnostica.ts';
import { installa, quandoCambiaInstalla, siPuoInstallare } from '../servizi/installa.ts';
import { installata, nativo } from '../servizi/piattaforma.ts';
import { programmaCopia, quandoCambiaCopia, statoCopia, togliSecondaCopia } from '../servizi/seconda-copia.ts';
import { lasciaArrivo, seSfida, useArrivo } from './arrivi.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore, useMessaggi } from './avvisi.tsx';
import { Campo, fa, Finestra, Levetta, peso, Scelte, Schede, Tendina } from './comuni.tsx';
import { faiBackup } from './copie.ts';
import { COMANDI, combinazione, scritti, tastiDi, type Comando } from './editor/scorciatoie.ts';
import { usePercorso, vai } from './percorso.ts';
import { Aggiornamento, Sostegno } from './pezzi.tsx';
import { cambiaPreferenze, caricaLibreria, caricaPreferenze, useLibreria, useLink, usePreferenze, useTelefono } from './usa.ts';
import { linguaApp, ora, t, tn } from '../nucleo/lingue.ts';
import { ChiudiDiario } from './diario/Chiuso.tsx';
import { Aggiornamenti } from './impostazioni/Aggiornamenti.tsx';
import { Dita } from './impostazioni/Dita.tsx';
import { EliminatiDiRecente } from './impostazioni/Eliminati.tsx';
import { RicordiFuori } from './impostazioni/RicordiFuori.tsx';
import { togliRicordi } from './ricordi-fuori.ts';
import { SceltaLingua } from './lingua.tsx';

const SCHEDE: readonly (readonly [string, string])[] = [['', 'Generali'], ['gesti', 'Con le dita'], ['scorciatoie', 'Scorciatoie'], ['dati', 'Dati e backup'], ['eliminati', 'Eliminati'], ...(nativo ? [['aggiornamenti', 'Aggiornamenti'] as const] : []), ['informazioni', 'Informazioni']];
export function Impostazioni(): ReactElement {
  const s = usePercorso()[1] ?? '';
  return (
    <div className="pagina-area impostazioni">
      <header className="testata"><h1>Impostazioni</h1></header>
      <Schede etichetta="Sezioni delle impostazioni" base="impostazioni" voci={SCHEDE} attiva={s} />
      {s === 'gesti' ? <Dita /> : s === 'scorciatoie' ? <Scorciatoie /> : s === 'dati' ? <Dati /> : s === 'eliminati' ? <EliminatiDiRecente /> : s === 'aggiornamenti' && nativo ? <Aggiornamenti /> : s === 'informazioni' ? <Informazioni /> : <Generali />}
    </div>
  );
}

/** I nomi che l'app ha imparato dalle correzioni: si vedono tutti e si dimenticano uno per uno. */
function NomiImparati({ attivo }: { attivo: boolean }): ReactElement {
  const [l, set] = useState<NomeImparato[]>([]); useEffect(() => { let vivo = true; const f = (): void => void leggiNomi().then((x) => { if (vivo) set(x); }).catch((e: unknown) => segnalaErrore(e)); f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  const nomi = [...new Set(l.map((x) => x.nome).filter(Boolean))], prova = (p: Promise<void>): void => void p.catch((e: unknown) => segnalaErrore(e));
  return <><Levetta nome="Impara i nomi che correggo" spiega="Se «Gatto» diventa «Briciola», nelle foto dopo prova a riconoscerla. Resta sul dispositivo e non vale per le persone." attiva={attivo} cambia={(nomiMiei) => cambiaPreferenze({ nomiMiei })} />{nomi.length > 0 && <div className="campo"><span className="nome">Nomi imparati</span><div className="gettoni">{nomi.map((n) => <button key={n} type="button" className="gettone" aria-label={`Dimentica «${n}»`} title="Dimentica" onClick={() => prova(dimentica(n))}>{n}<X size={13} /></button>)}</div>{nomi.length > 1 && <p><button type="button" className="link" onClick={() => prova(dimenticaTutto())}>Dimentica tutti</button></p>}</div>}</>;
}

function Generali(): ReactElement {
  const p = usePreferenze(), telefono = useTelefono(), miei = useLibreria('tema'), ai = fornitori()[0], [scaricato, setScaricato] = useState(false);
  useEffect(() => { if ('caches' in window) void caches.has('lif-ai-1').then(setScaricato).catch(() => {}); }, [p.ai]);
  return (
    <div className="gruppi-impostazioni">
      <section><h2>Lingua</h2><Campo nome="Lingua dell’app"><SceltaLingua /></Campo><p className="tenue">Cambiandola l’app si ricarica. I testi che hai scritto tu restano come sono.</p></section>
      <section><h2>Aspetto</h2><div className="campo"><span className="nome">Colori</span><Scelte capo etichetta="Colori" valore={p.aspetto} voci={[{ v: 'scuro', nome: 'Scuri' }, { v: 'chiaro', nome: 'Chiari' }, { v: 'contrasto', nome: 'Alto contrasto' }, { v: 'sistema', nome: 'Come il dispositivo' }]} cambia={(aspetto) => cambiaPreferenze({ aspetto })} /></div><p className="tenue">Le scene e il quaderno restano come sono: cambia solo l’app intorno.</p>
        <div className="campo"><span className="nome">Grandezza delle scritte</span><Scelte etichetta="Grandezza delle scritte" valore={String(p.testo) as '100' | '125' | '150'} voci={[{ v: '100', nome: 'Normali' }, { v: '125', nome: 'Grandi' }, { v: '150', nome: 'Molto grandi' }]} cambia={(v) => cambiaPreferenze({ testo: Number(v) as 100 | 125 | 150 })} /></div>
        <div className="campo"><span className="nome">Densità</span><Scelte etichetta="Densità" valore={p.densita} voci={[{ v: 'compatta', nome: 'Compatta' }, { v: 'standard', nome: 'Standard' }, { v: 'spaziosa', nome: 'Spaziosa' }]} cambia={(densita) => cambiaPreferenze({ densita })} /></div><p className="tenue">Stringe o allarga tutto insieme: testi, comandi e schede.</p>{!telefono && <Levetta nome="Barra laterale stretta" spiega="Solo le icone: i nomi compaiono passandoci sopra" attiva={p.barraStretta} cambia={(barraStretta) => cambiaPreferenze({ barraStretta })} />}</section>
      <section><h2>I progetti nuovi</h2><div className="due"><Campo nome="Tema"><Tendina valore={p.tema} voci={[...TEMI.map((t) => ({ v: t.id, nome: t.nome })), ...miei.map((v) => ({ v: v.dati.id, nome: v.nome, }))]} cambia={(tema) => cambiaPreferenze({ tema })} /></Campo><Campo nome="Lingua delle azioni"><Tendina valore={p.lingua} voci={NOMI_LINGUE} cambia={(lingua) => cambiaPreferenze({ lingua })} /></Campo></div><p className="tenue">I progetti già iniziati non cambiano. I temi si vedono e si creano nella <a href="#/libreria/temi">Libreria</a>.</p></section>
      <section><h2>Sul foglio</h2><Levetta nome="Aggancia agli altri elementi" spiega="Mentre trascini, bordi e centri si allineano da soli" attiva={p.aggancia} cambia={(aggancia) => cambiaPreferenze({ aggancia })} /><Levetta nome="Mostra le guide" attiva={p.guide} cambia={(guide) => cambiaPreferenze({ guide })} /><Levetta nome="Mostra i righelli" attiva={p.righelli} cambia={(righelli) => cambiaPreferenze({ righelli })} /></section>
      <section><h2>Nell’editor</h2><Levetta nome="Modalità essenziale" spiega="Meno cassetti e meno sezioni. Il resto torna con «Mostra tutto»" attiva={p.essenziale} cambia={(essenziale) => cambiaPreferenze({ essenziale })} /><Levetta nome="Consigli nella barra" spiega="Un suggerimento alla volta, dopo ciò che hai appena fatto" attiva={p.consigli.accesi} cambia={(accesi) => cambiaPreferenze({ consigli: { accesi, rifiuti: 0 } })} /></section>
      <ChiudiDiario />
      {nativo && <RicordiFuori />}
      <section><h2>Movimento</h2><Levetta nome="Animazioni" spiega="Contorni che tremano, transizioni e luci nella Home" attiva={p.animazioni} cambia={(animazioni) => cambiaPreferenze({ animazioni })} /><Levetta nome="Profondità" spiega="Guardando una scena, inclini il telefono e il soggetto si stacca appena dallo sfondo. Con il mouse basta muoverlo" attiva={p.profondita} spenta={!p.animazioni} cambia={(profondita) => cambiaPreferenze({ profondita })} /></section>
      {ai && <section><h2>Riconoscimento automatico</h2><Levetta nome="Riconosci soggetti e cose nelle foto" spiega={<>{ai.descrizione} La prima volta scarica {peso(ai.scarica)}, poi funziona anche senza rete. Senza, restano tutti gli altri strumenti di selezione.</>} attiva={p.ai} cambia={(v) => cambiaPreferenze({ ai: v })} />{!p.ai && scaricato && <button type="button" className="p piccolo" onClick={() => void caches.delete('lif-ai-1').then(() => { setScaricato(false); avvisa('Dati del riconoscimento tolti dal dispositivo'); }).catch((e: unknown) => segnalaErrore(e))}>Togli i dati scaricati</button>}{p.ai && <NomiImparati attivo={p.nomiMiei} />}</section>}
      <section><h2>Rete</h2><Levetta nome="Controlla novità e collegamenti" spiega="Legge due piccoli file pubblici da GitHub: la versione più recente e gli indirizzi di Ko-fi e Discord. Non invia niente di tuo." attiva={p.rete} cambia={(rete) => cambiaPreferenze({ rete })} /></section>
      <section><h2>Spiegazioni</h2><Levetta nome="Spiega gli strumenti la prima volta" spiega="Due righe quando apri qualcosa di nuovo" attiva={!p.impara.spento} cambia={(si) => cambiaPreferenze({ impara: { ...p.impara, spento: !si } })} /><p><a href="#/impara">Le lezioni</a> si possono rifare quando vuoi.</p></section>
      <section><h2>Sostegno</h2><Levetta nome="Mostra il riquadro Ko-fi nella Home" attiva={p.mostraSostegno} cambia={(mostraSostegno) => cambiaPreferenze({ mostraSostegno })} /><Sostegno /></section>
    </div>
  );
}

// ── Scorciatoie ─────────────────────────────────────────────────────────────────────────────────────────────

function Scorciatoie(): ReactElement {
  const { scorciatoie } = usePreferenze(), [ascolta, set] = useState<string | null>(null), gruppi = [...new Set(COMANDI.map((c) => c.gruppo))];
  const assegna = async (c: Comando, tasti: string): Promise<void> => {
    const altro = COMANDI.find((x) => x.id !== c.id && tasti && tastiDi(x) === tasti);
    if (altro && !(await conferma({ titolo: `«${scritti(tasti)}» serve già a «${altro.nome}»`, testo: `Se la dai a «${c.nome}», «${altro.nome}» resta senza scorciatoia.`, si: 'Sposta qui' }))) return;
    const n = { ...scorciatoie, ...(altro ? { [altro.id]: '' } : {}), [c.id]: tasti }; for (const x of COMANDI) if (n[x.id] === x.tasti) delete n[x.id];
    cambiaPreferenze({ scorciatoie: n });
  };
  useEffect(() => {
    if (!ascolta) return;
    const c = COMANDI.find((x) => x.id === ascolta)!, giu = (e: KeyboardEvent): void => { e.preventDefault(); e.stopPropagation(); if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return; set(null); if (e.key === 'Escape') return; void assegna(c, e.key === 'Backspace' ? '' : combinazione(e)); }, via = (): void => set(null);
    document.addEventListener('keydown', giu, true); addEventListener('pointerdown', via);
    return () => { document.removeEventListener('keydown', giu, true); removeEventListener('pointerdown', via); };
  });
  return (
    <>
      <div className="riga capo" style={{ marginBottom: 20 }}><p className="tenue">Scegli una combinazione e premi i tasti nuovi. Esc annulla, Cancella la toglie.</p>{Object.keys(scorciatoie).length > 0 && <button type="button" className="p piccolo spinge" onClick={() => cambiaPreferenze({ scorciatoie: {} })}><RotateCcw size={15} />Tutte come all’inizio</button>}</div>
      <div className="scorciatoie">{gruppi.map((g) => <section key={g}><h2 className="titoletto">{g}</h2><ul className="lista-semplice">{COMANDI.filter((c) => c.gruppo === g).map((c) => { const t = tastiDi(c); return <li key={c.id}><span>{c.nome}</span><button type="button" className="tasto" aria-label={`${c.nome}: ${t ? scritti(t) : 'nessuna scorciatoia'}. Cambia`} aria-pressed={ascolta === c.id} onPointerDown={(e) => e.stopPropagation()} onClick={() => set(ascolta === c.id ? null : c.id)}>{ascolta === c.id ? 'Premi i tasti…' : t ? scritti(t) : 'Nessuna'}</button></li>; })}</ul></section>)}</div>
    </>
  );
}

// ── Dati ────────────────────────────────────────────────────────────────────────────────────────────────────

function Dati(): ReactElement {
  const p = usePreferenze(), [s, setS] = useState<Spazio | null>(null), [lavora, setLavora] = useState(''), [a, setA] = useState<Anteprima | null>(null), [pezzi, setPezzi] = useState(false), [esito, setEsito] = useState<Controllo | null>(null), file = useRef<HTMLInputElement>(null), conta = (): void => { void spazio().then(setS); };
  useEffect(conta, []);
  const salva = (parti: readonly Parte[] | null = null): void => { setPezzi(false); void faiBackup(setLavora, parti); };
  useArrivo((x) => x.tipo === 'completo' || x.tipo === 'parziale', setA);
  const apri = async (f: File): Promise<void> => { setLavora('Controllo il file…'); try { const x = await leggiBackup(f); if (x.tipo === 'libreria') { lasciaArrivo(x); vai('/libreria/pacchetti'); } else setA(x); } catch (e) { segnalaErrore(e, 'Non riesco a leggere il backup.'); } finally { setLavora(''); } };
  const applica = async (come: 'unisci' | 'sostituisci'): Promise<void> => {
    if (come === 'sostituisci' && !(await conferma({ titolo: 'Sostituire tutto quello che c’è adesso?', testo: 'Progetti, diario, collezione e preferenze di questo dispositivo vengono cancellati e rimpiazzati con il contenuto del backup.', si: 'Sostituisci tutto', pericolo: true }))) return;
    const b = a!; setA(null); setLavora('Ripristino…'); try { const n = await b.applica(come); await caricaPreferenze(); await caricaLibreria(); conta(); if (b.tipo === 'progetto' && await seSfida(n.progettoId)) return; avvisa(n.scritti ? 'Ripristino completato' : 'Avevi già tutto quello che c’è nel backup'); } catch (e) { segnalaErrore(e, 'Il ripristino non è riuscito: i dati di prima sono ancora al loro posto.'); } finally { setLavora(''); }
  };
  const cancella = async (): Promise<void> => { const parola = t('CANCELLA'), scritto = await chiediTesto('Cancellare tutti i dati?', '', { nome: `Scrivi ${parola} per confermare`, si: 'Cancella tutto', testo: 'Progetti, foto importate, diario, collezione e preferenze spariscono da questo dispositivo, senza possibilità di recupero. Fai prima un backup.' }); if (scritto?.trim().toUpperCase() !== parola.toUpperCase()) { if (scritto) avvisa('Non ho cancellato niente.'); return; } try { if (nativo) { await togliSecondaCopia(); await togliRicordi(); } await svuotaTutto(); await caches.delete('lif-condivisi').catch(() => false); location.hash = '/'; location.reload(); } catch (e) { segnalaErrore(e); } };
  const q = s && s.totale ? Math.min(100, (s.usato / s.totale) * 100) : 0, cartella = useSyncExternalStore(quandoCambiaCartella, () => statoCartella().collegata);
  return (
    <div className="gruppi-impostazioni">
      <section><h2>Backup</h2><p>Un solo file con tutto: progetti, foto, diario, collezione, libreria e preferenze. Mettilo dove vuoi, anche su un altro dispositivo.</p><div className="riga capo"><button type="button" className="p primo" disabled={!!lavora} onClick={() => salva()}><HardDriveDownload size={18} />Fai un backup</button><button type="button" className="p" disabled={!!lavora} onClick={() => setPezzi(true)}><ListChecks size={18} />Solo una parte</button><button type="button" className="p" disabled={!!lavora} onClick={() => file.current?.click()}><FileUp size={18} />Ripristina</button><input ref={file} type="file" hidden accept=".lifeframed,application/zip" aria-label="File di backup" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apri(f); }} /></div><p className="tenue" role="status">{lavora || (p.ultimoBackup ? `Ultimo backup: ${fa(p.ultimoBackup)}.` : 'Non hai ancora fatto un backup da questo dispositivo.')}</p></section>
      {nativo ? <SecondaCopia /> : <CartellaCondivisa />}
      <section><h2>Spazio occupato</h2>{s ? <><div className="barra-avanti" role="img" aria-label={`Usati ${peso(s.usato)} di ${peso(s.totale)}`}><i style={{ width: `${Math.max(q, 0.6)}%` }} /></div><p>{peso(s.usato)} usati. Il browser concede fino a {peso(s.totale)}.</p><p className="tenue">{nativo ? 'I dati stanno nella memoria privata dell’app.' : s.persistente ? <><ShieldCheck size={15} style={{ verticalAlign: '-2px' }} /> I dati sono protetti: il browser non li cancella da solo.</> : 'Se il dispositivo resta senza spazio, il browser potrebbe cancellare i dati dei siti.'}</p></> : <p className="tenue">Il browser non dice quanto spazio c’è.</p>}<div className="riga capo">{s && !s.persistente && !nativo && <button type="button" className="p piccolo" onClick={() => void rendiPersistente().then((si) => { conta(); avvisa(si ? 'Dati protetti' : 'Il browser per ora non lo permette. Installare l’app o usarla spesso aiuta.'); })}>Proteggi i dati</button>}<button type="button" className="p piccolo" onClick={() => void pulisciRisorse(0).then((r) => { conta(); avvisa(!r ? 'Per ora le lascio: c’è una scena o una bozza aperta in un’altra scheda, o qualcosa che puoi ancora annullare. Riprova tra poco.' : r.tolte ? tn(r.tolte, 'Tolta un’immagine che non usavi più ({2})', 'Tolte {1} immagini che non usavi più ({2})', peso(r.byte)) : 'Non c’è niente da togliere', r ? {} : { dura: 7000 }); }).catch((e: unknown) => segnalaErrore(e))}>Togli le foto non usate</button></div></section>
      <section><h2>Controlla l’archivio</h2><p>Prova ad aprire ogni progetto e cerca foto o suoni che mancano. Non cambia niente.</p><div className="riga capo"><button type="button" className="p" disabled={!!lavora} onClick={() => { setLavora('Controllo l’archivio…'); void controllaArchivio().then(setEsito, (e: unknown) => segnalaErrore(e)).finally(() => setLavora('')); }}><ShieldCheck size={18} />Controlla</button></div></section>
      <section><h2>Dove sono i tuoi dati</h2><p>{nativo ? 'Tutto resta in questo telefono.' : cartella === 'no' ? 'Tutto resta in questo browser.' : 'Tutto resta in questo browser e nella cartella che hai scelto.'} Non c’è un account, non c’è un server: l’app non manda le foto a nessuno, e nemmeno noi possiamo vederle. Per questo il backup è importante.</p></section>
      <section><h2>Cancella tutto</h2><button type="button" className="p pericolo" onClick={() => void cancella()}><Trash2 size={17} />Cancella tutti i dati</button></section>
      {pezzi && <SoloUnaParte chiudi={() => setPezzi(false)} fai={salva} />}
      {esito && <EsitoControllo x={esito} chiudi={() => setEsito(null)} />}
      {a && <Finestra titolo="Che cosa c’è nel file" nome="ripristino" chiudi={() => setA(null)} piede={<>{a.tipo === 'completo' && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={() => void applica('sostituisci')}>Sostituisci tutto</button>}<button type="button" className="p vuoto" onClick={() => setA(null)}>Annulla</button><button type="button" className="p primo" onClick={() => void applica('unisci')}>Aggiungi ai miei dati</button></>}><div className="colonna"><p className="tenue">{a.tipo === 'completo' ? 'Backup completo' : a.tipo === 'parziale' ? 'Una parte dei dati' : 'Un progetto'}{a.creato ? ` del ${new Date(a.creato).toLocaleDateString(linguaApp(), { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}, fatto con la versione {a.app || t('sconosciuta')}.</p><ul className="lista-semplice">{(Object.entries(a.conteggi) as [NomeTabella, number][]).filter(([k]) => NOMI_DATI[k]).map(([k, n]) => <li key={k}>{NOMI_DATI[k]!(n)}</li>)}<li>{tn(a.foto, '{1} foto', '{1} foto')}</li></ul>{a.scartate > 0 && <p className="tenue">{a.scartate === 1 ? 'Una riga rovinata è stata lasciata fuori.' : `${a.scartate} righe rovinate sono state lasciate fuori.`}</p>}<p className="tenue">«Aggiungi ai miei dati» tiene, per ogni cosa, la versione modificata più di recente. Preferenze e foto che hai già non cambiano.</p></div></Finestra>}
    </div>
  );
}

const PARTI: Record<Parte, [string, string]> = { progetti: ['Progetti', 'Scene, storie e pagine, con le loro foto, i suoni e le versioni precedenti.'], diario: ['Diario', 'Pagine, ricordi, luoghi e sfide.'], collezione: ['Collezione', 'Giochi, copie, copertine e ricordi di gioco.'], libreria: ['Libreria', 'Adesivi, temi, modelli, font, e le foto e i suoni che tieni da parte.'], preferenze: ['Preferenze', 'Lingua, aspetto, scorciatoie, moodboard e automazioni.'] };
/** Un backup di alcune parti: più leggero, per esempio per portare solo la collezione su un altro dispositivo. */
function SoloUnaParte({ chiudi, fai }: { chiudi: () => void; fai: (p: readonly Parte[]) => void }): ReactElement {
  const [s, set] = useState<readonly Parte[]>([]), tutte = Object.keys(PARTI) as Parte[];
  return <Finestra titolo="Che cosa salvo" nome="parti" chiudi={chiudi} piede={<><button type="button" className="p vuoto spinge" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={!s.length} onClick={() => fai(s)}><HardDriveDownload size={17} />Salva</button></>}><div className="colonna">{tutte.map((p) => <Levetta key={p} nome={PARTI[p][0]} spiega={PARTI[p][1]} attiva={s.includes(p)} cambia={(si) => set(si ? tutte.filter((x) => x === p || s.includes(x)) : s.filter((x) => x !== p))} />)}<p className="tenue">Per stare tranquillo serve il backup completo: questo tiene solo quello che scegli.</p></div></Finestra>;
}
function EsitoControllo({ x, chiudi }: { x: Controllo; chiudi: () => void }): ReactElement {
  const bene = !x.mancano.length && !x.rotti.length;
  return <Finestra titolo={bene ? 'È tutto a posto' : 'C’è qualcosa da guardare'} nome="controllo" chiudi={chiudi} piede={<button type="button" className="p primo spinge" onClick={chiudi}>Chiudi</button>}><div className="colonna"><p>{tn(x.progetti, 'Un progetto controllato', '{1} progetti controllati')}, {tn(x.immagini, 'un file tra foto e suoni', '{1} file tra foto e suoni')}.</p>
    {x.rotti.length > 0 && <div><h3 className="titoletto">Non si aprono</h3><ul className="lista-semplice">{x.rotti.map((n, i) => <li key={i}>{n}</li>)}</ul><p className="tenue">Se hai un backup, ripristinalo con «Aggiungi ai miei dati».</p></div>}
    {x.mancano.length > 0 && <div><h3 className="titoletto">Manca un file</h3><ul className="lista-semplice">{x.mancano.map((m, i) => <li key={i}><a href={`#${m.vai}`} onClick={chiudi}>{m.dove || t('Senza titolo')}</a><span className="minuto">{tn(m.quante, 'uno', '{1} file')}</span></li>)}</ul><p className="tenue">Il resto della scena c’è: basta rimettere la foto. Se hai un backup, ripristinandolo tornano anche i file.</p></div>}</div></Finestra>;
}

/** Solo nell'app Android: una copia che si tiene da sola, fuori dall'archivio della WebView. */
function SecondaCopia(): ReactElement {
  const { secondaCopia } = usePreferenze(), c = useSyncExternalStore(quandoCambiaCopia, statoCopia);
  const cambia = (si: boolean): void => { cambiaPreferenze({ secondaCopia: si }); if (si) programmaCopia(); else void togliSecondaCopia().catch((e: unknown) => segnalaErrore(e, 'Non riesco a togliere la copia.')); };
  return <section><h2>Seconda copia</h2><Levetta nome="Tieni una seconda copia dei dati" spiega="Si aggiorna da sola e resta dentro l’app. Se Android svuota l’archivio perché la memoria è piena, all’avvio riprendi da qui. Occupa quanto le tue foto e sparisce se disinstalli l’app: non sostituisce il backup." attiva={secondaCopia} cambia={cambia} />{secondaCopia && <p className="tenue" role="status">{c.errore ? `L’ultima copia non è riuscita: ${c.errore}` : c.quando ? `Aggiornata ${fa(c.quando)}, ${peso(c.byte)}.` : 'La prima copia si fa tra poco.'}</p>}</section>;
}

const DOVE: Record<string, string> = { progetti: 'Progetto', diario: 'Pagina di diario', ricordi: 'Ricordo', luoghi: 'Luogo', giochi: 'Gioco', ricordiGioco: 'Ricordo di gioco', libreria: 'Pezzo della Libreria', copie: 'Copia di un gioco', franchise: 'Serie' };
/** Più dispositivi con gli stessi dati, attraverso una cartella di chi usa l'app. */
function CartellaCondivisa(): ReactElement {
  const c = useSyncExternalStore(quandoCambiaCartella, statoCartella), [apre, setApre] = useState(false), prova = (f: Promise<unknown>): void => void f.catch((e: unknown) => segnalaErrore(e, 'Con la cartella qualcosa non ha funzionato.'));
  const scegli = async (): Promise<void> => {
    setApre(true);
    try {
      const x = await scegliCartella(); if (!x) return;
      if (!(await conferma({ titolo: x.altri.length ? 'Unire i dati dei tuoi dispositivi?' : 'Tenere qui i tuoi dati?', testo: `${x.altri.length ? `In questa cartella c’è già: ${x.altri.join(', ')}. I dati si uniscono e di ogni cosa resta la versione più recente. ` : ''}Nella cartella «${x.cartella.name}» finiscono le tue foto, i testi e la collezione, senza password: li può leggere chi può aprirla. Se è una cartella di Drive, Dropbox o simili, quel servizio li copierà online.`, si: x.altri.length ? 'Unisci' : 'Usa questa cartella' }))) return;
      await collega(x.cartella); avvisa('Cartella collegata');
    } catch (e) { segnalaErrore(e, 'Non riesco a usare quella cartella.'); } finally { setApre(false); }
  };
  const elimina = async (l: readonly Eliminata[]): Promise<void> => {
    if (!(await conferma({ titolo: l.length === 1 ? `Eliminare anche qui «${l[0]!.titolo}»?` : `Eliminare anche qui ${l.length} cose?`, testo: 'Le hai già eliminate su un altro dispositivo.', si: 'Elimina', pericolo: true }))) return;
    try { await togliRighe(l); nonPiu(l); await sincronizza(); avvisa(l.length === 1 ? 'Eliminato anche qui' : 'Eliminate anche qui'); } catch (e) { segnalaErrore(e); }
  };
  if (!cartellaPossibile()) return <section><h2>Più dispositivi</h2><p>Con Chrome o Edge su un computer puoi tenere uguali più dispositivi attraverso una tua cartella, per esempio di Drive o Dropbox, senza account. Questo browser non lo permette: usa il backup.</p></section>;
  return (
    <section><h2>Più dispositivi</h2><p>Scegli una cartella tua, anche di Drive, Dropbox o OneDrive: chi la usa da un altro computer ritrova progetti, foto, diario e collezione. Niente account.</p>
      {c.collegata === 'no' ? <button type="button" className="p" disabled={apre} onClick={() => void scegli()}><FolderSync size={18} />Scegli la cartella</button> : <>
        <p role="status">{c.lavora ? 'Guardo che cosa è cambiato…' : c.collegata === 'chiede' ? `Il browser vuole di nuovo il tuo permesso per usare «${c.cartella}».` : c.errore ? `Non è andata: ${c.errore}` : <>Cartella «{c.cartella}», aggiornata {fa(c.quando)}.</>}</p>
        <div className="riga capo">{c.collegata === 'chiede' ? <button type="button" className="p primo" onClick={() => prova(riprendi())}><FolderSync size={18} />Riprendi</button> : <button type="button" className="p" disabled={c.lavora} onClick={() => prova(sincronizza())}><RefreshCw size={17} />Aggiorna adesso</button>}<button type="button" className="p vuoto" onClick={() => void conferma({ titolo: 'Scollegare la cartella?', testo: 'I dati restano su questo dispositivo e i file restano nella cartella. Semplicemente non si aggiornano più.', si: 'Scollega' }).then((si) => { if (si) prova(scollega()); })}>Scollega</button></div>
        <ul className="lista-semplice dispositivi"><li><button type="button" className="p piccolo vuoto" title="Cambia nome" onClick={() => void chiediTesto('Come si chiama questo dispositivo?', c.nome).then((n) => { if (n) prova(chiamaDispositivo(n)); })}>{c.nome}</button><span className="minuto">questo</span></li>{c.altri.map((x) => <li key={x.id}><span>{x.nome}</span><span className="minuto">{x.quando ? fa(x.quando) : ''}</span><button type="button" className="pi mini" aria-label={`Togli «${x.nome}» dalla cartella`} title="Non lo uso più" onClick={() => void conferma({ titolo: `Togliere «${x.nome}»?`, testo: 'Il suo file sparisce dalla cartella. Se lo riapri, ricompare.', si: 'Togli' }).then((si) => { if (si) prova(togliDispositivo(x.id)); })}><X size={15} /></button></li>)}</ul>
        {c.via.length > 0 && <div className="riquadro"><strong>{tn(c.via.length, 'Una cosa eliminata su un altro dispositivo', '{1} cose eliminate su un altro dispositivo')}</strong><ul className="lista-semplice">{c.via.slice(0, 8).map((x) => <li key={x.chiave}>{x.titolo}<span className="minuto">{t(DOVE[x.tabella] ?? x.tabella)}</span></li>)}</ul>{c.via.length > 8 && <p className="minuto">e altre {c.via.length - 8}</p>}<div className="riga capo"><button type="button" className="p piccolo pericolo" onClick={() => void elimina(c.via)}>Elimina anche qui</button><button type="button" className="p piccolo" onClick={() => prova(tieniLo(c.via))}>Tieni qui</button></div></div>}
        <p className="tenue">Si aggiorna da sola mentre l’app è aperta. Non passano le preferenze e le versioni precedenti dei progetti.</p></>}
    </section>
  );
}
async function togliRighe(l: readonly Eliminata[]): Promise<void> { const insieme = l.flatMap((x) => (x.tabella === 'progetti' || x.tabella === 'diario' || x.tabella === 'ricordi' || x.tabella === 'ricordiGioco' ? [{ t: x.tabella, id: x.id }] : [])); if (insieme.length) await eliminaInsieme(insieme); for (const x of l) if (!insieme.some((y) => y.id === x.id)) await togli(x.tabella, x.id); }

// ── Informazioni ────────────────────────────────────────────────────────────────────────────────────────────

/** I testi viaggiano con l'app: si leggono anche senza rete. */
function Licenze({ chiudi }: { chiudi: () => void }): ReactElement {
  const [t, setT] = useState('');
  useEffect(() => { void Promise.all(['licenze.txt', 'font/LICENZE.txt', 'licenze-gpl-3.txt'].map(async (f) => { const r = await fetch(new URL(f, document.baseURI)); if (!r.ok) throw new Error(`Risposta ${r.status}`); return r.text(); })).then((x) => setT(x.join('\n\n\n')), (e: unknown) => segnalaErrore(e, 'Non riesco ad aprire le licenze.')); }, []);
  return <Finestra titolo="Licenze" ampia chiudi={chiudi}><pre className="licenze">{t || 'Un attimo…'}</pre></Finestra>;
}

/** Gli avvisi già spariti, con l'ora: per esempio dove è finito un file. Restano solo finché l'app è aperta, e nel report non ci vanno. */
function UltimiMessaggi(): ReactElement | null {
  const l = useMessaggi(); if (!l.length) return null;
  return <section><h2>Gli ultimi messaggi</h2><ul className="lista-semplice ultimi-messaggi">{l.map((x, i) => <li key={i} className={x.errore ? 'errore' : undefined}><span>{x.testo}</span><time className="minuto">{ora(x.quando)}</time></li>)}</ul><p className="tenue">Gli ultimi dieci, finché l’app resta aperta.</p></section>;
}

function Informazioni(): ReactElement {
  const [licenze, setLicenze] = useState(false), { links } = useLink(), pronta = useSyncExternalStore(quandoCambiaInstalla, siPuoInstallare), ios = /iPhone|iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const copia = async (): Promise<void> => { try { await navigator.clipboard.writeText(await report()); avvisa('Report copiato: incollalo nella segnalazione'); } catch (e) { segnalaErrore(e, 'Non riesco a copiare.'); } }, L = ({ v, testo }: { v: (typeof links)['kofi']; testo: string }): ReactElement | null => (v.enabled ? <a href={v.url} target="_blank" rel="noopener noreferrer">{testo}</a> : null);
  return (
    <div className="gruppi-impostazioni">
      <section><h2>Life is Framed {VERSIONE}</h2><p>Trasforma le tue foto in scene di un’avventura narrativa: contorni disegnati a mano, nomi, azioni, dialoghi, pagine di diario. Più uno scaffale per i giochi che hai amato.</p><div className="riga capo">{nativo ? <a className="p primo" href="#/impostazioni/aggiornamenti">Aggiornamenti</a> : <Aggiornamento className="p primo" />}<button type="button" className="p" onClick={() => void copia()}><ClipboardCopy size={17} />Copia il report diagnostico</button></div><p className="tenue">Il report contiene versione, browser, spazio e ultimi errori. Niente titoli, testi, foto o luoghi.</p></section>
      {!installata() && <section><h2>Sul tuo dispositivo</h2>{pronta ? <><p>Installata, l’app si apre da sola in una finestra e funziona anche senza rete.</p><button type="button" className="p primo" style={{ justifySelf: 'start' }} onClick={() => void installa().then((si) => { if (si) avvisa('Installata'); })}><Download size={17} />Installa l’app</button></> : ios ? <p>Su iPhone e iPad: apri il menu Condividi di Safari e scegli «Aggiungi alla schermata Home».</p> : <p>Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home»: funziona anche senza rete.</p>}</section>}
      {!nativo && <section><h2>L’app per Android</h2><p>La stessa app in un file APK: salva le foto nella galleria e compare nel menu «Condividi» del telefono.</p><p><a className="p" href="#/scarica"><Smartphone size={17} />Scarica l’APK</a></p></section>}
      <UltimiMessaggi />
      <Sostegno />
      <section><h2>Collegamenti</h2><p className="collegamenti"><L v={links.discord} testo="Discord" /><L v={links.github} testo="Codice sorgente" /><L v={links.changelog} testo="Novità delle versioni" /><L v={links.documentation} testo="Guida" /><L v={links.bugs} testo="Segnala un problema" /><L v={links.ideas} testo="Proponi un’idea" /></p></section>
      <section><h2>Chiarezza</h2><p>Life is Framed è un progetto gratuito fatto da appassionati, ispirato alle avventure narrative e in particolare a Life is Strange. Non è affiliato, sponsorizzato o approvato da Square Enix, Dontnod Entertainment o Deck Nine. Life is Strange è un marchio di Square Enix.</p><p>Contorni, tasti, adesivi, carte, modelli e scena iniziale sono originali: l’app non contiene immagini, loghi, musiche o testi presi dai giochi. Le copertine della Collezione le aggiungi tu.</p></section>
      <section><h2>Licenze</h2><p>Codice con licenza MIT. Font con SIL Open Font License o Apache 2.0. Icone Lucide (ISC). Mappa Natural Earth (pubblico dominio). Reti neurali EfficientDet, MobileNet e U²-Net (Apache 2.0). Ricerca dei volti: pico (MIT). Lettore delle foto HEIC: libheif (LGPL 3.0). Foto d’esempio in pubblico dominio o CC0: il gatto di Stéfan van der Walt, il caffè di Rachel Michetti.</p><button type="button" className="p piccolo" style={{ justifySelf: 'start' }} onClick={() => setLicenze(true)}>Leggi tutte le licenze</button>{licenze && <Licenze chiudi={() => setLicenze(false)} />}</section>
    </div>
  );
}
