// Impostazioni: preferenze, scorciatoie, dati e backup, informazioni. Ogni voce ha effetto subito.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { ClipboardCopy, Download, FileUp, HardDriveDownload, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react';
import { backupCompleto, leggiBackup, NOMI_DATI, type Anteprima } from '../dati/backup.ts';
import { rendiPersistente, spazio, svuotaTutto, type NomeTabella, type Spazio } from '../dati/db.ts';
import { oggi } from '../dati/ricordi.ts';
import { pulisciRisorse } from '../dati/progetti.ts';
import { fornitori } from '../ai/fornitori.ts';
import { NOMI_LINGUE } from '../modelli/azioni.ts';
import { TEMI } from '../modelli/temi.ts';
import { APK, VERSIONE } from '../servizi/aggiornamenti.ts';
import { report } from '../servizi/diagnostica.ts';
import { installa, quandoCambiaInstalla, siPuoInstallare } from '../servizi/installa.ts';
import { apriLink, installata, nativo } from '../servizi/piattaforma.ts';
import { salvaFile } from '../servizi/salva.ts';
import { programmaCopia, quandoCambiaCopia, statoCopia, togliSecondaCopia } from '../servizi/seconda-copia.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore } from './avvisi.tsx';
import { Campo, fa, Finestra, Levetta, peso, Schede, Tendina } from './comuni.tsx';
import { COMANDI, combinazione, scritti, tastiDi, type Comando } from './editor/scorciatoie.ts';
import { usePercorso } from './percorso.ts';
import { Aggiornamento, Sostegno } from './pezzi.tsx';
import { cambiaPreferenze, caricaLibreria, caricaPreferenze, useLibreria, useLink, usePreferenze } from './usa.ts';

const SCHEDE = [['', 'Generali'], ['scorciatoie', 'Scorciatoie'], ['dati', 'Dati e backup'], ['informazioni', 'Informazioni']] as const;
export function Impostazioni(): ReactElement {
  const s = usePercorso()[1] ?? '';
  return (
    <div className="pagina-area impostazioni">
      <header className="testata"><h1>Impostazioni</h1></header>
      <Schede etichetta="Sezioni delle impostazioni" base="impostazioni" voci={SCHEDE} attiva={s} />
      {s === 'scorciatoie' ? <Scorciatoie /> : s === 'dati' ? <Dati /> : s === 'informazioni' ? <Informazioni /> : <Generali />}
    </div>
  );
}

function Generali(): ReactElement {
  const p = usePreferenze(), miei = useLibreria('tema'), ai = fornitori()[0], [scaricato, setScaricato] = useState(false);
  useEffect(() => { if ('caches' in window) void caches.has('lif-ai-1').then(setScaricato).catch(() => {}); }, [p.ai]);
  return (
    <div className="gruppi-impostazioni">
      <section><h2>I progetti nuovi</h2><div className="due"><Campo nome="Tema"><Tendina valore={p.tema} voci={[...TEMI.map((t) => ({ v: t.id, nome: t.nome })), ...miei.map((v) => ({ v: v.dati.id, nome: v.nome, }))]} cambia={(tema) => cambiaPreferenze({ tema })} /></Campo><Campo nome="Lingua delle azioni"><Tendina valore={p.lingua} voci={NOMI_LINGUE} cambia={(lingua) => cambiaPreferenze({ lingua })} /></Campo></div><p className="tenue">I progetti già iniziati non cambiano. I temi si vedono e si creano nella <a href="#/libreria/temi">Libreria</a>.</p></section>
      <section><h2>Sul foglio</h2><Levetta nome="Aggancia agli altri elementi" spiega="Mentre trascini, bordi e centri si allineano da soli" attiva={p.aggancia} cambia={(aggancia) => cambiaPreferenze({ aggancia })} /><Levetta nome="Mostra le guide" attiva={p.guide} cambia={(guide) => cambiaPreferenze({ guide })} /><Levetta nome="Mostra i righelli" attiva={p.righelli} cambia={(righelli) => cambiaPreferenze({ righelli })} /></section>
      <section><h2>Movimento</h2><Levetta nome="Animazioni" spiega="Contorni che tremano, transizioni e luci nella Home" attiva={p.animazioni} cambia={(animazioni) => cambiaPreferenze({ animazioni })} /></section>
      {ai && <section><h2>Selezione automatica</h2><Levetta nome="Usa il riconoscimento del soggetto" spiega={<>{ai.descrizione} La prima volta scarica {peso(ai.scarica)}, poi funziona anche senza rete. Senza, restano tutti gli altri strumenti di selezione.</>} attiva={p.ai} cambia={(v) => cambiaPreferenze({ ai: v })} />{!p.ai && scaricato && <button type="button" className="p piccolo" onClick={() => void caches.delete('lif-ai-1').then(() => { setScaricato(false); avvisa('Modulo tolto dal dispositivo'); }).catch((e: unknown) => segnalaErrore(e))}>Togli il modulo scaricato</button>}</section>}
      <section><h2>Rete</h2><Levetta nome="Controlla novità e collegamenti" spiega="Legge due piccoli file pubblici da GitHub: la versione più recente e gli indirizzi di Ko-fi e Discord. Non invia niente di tuo." attiva={p.rete} cambia={(rete) => cambiaPreferenze({ rete })} /></section>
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
  const p = usePreferenze(), [s, setS] = useState<Spazio | null>(null), [lavora, setLavora] = useState(''), [a, setA] = useState<Anteprima | null>(null), file = useRef<HTMLInputElement>(null), conta = (): void => { void spazio().then(setS); };
  useEffect(conta, []);
  const salva = async (): Promise<void> => { setLavora('Preparo il backup…'); try { const b = await backupCompleto(VERSIONE, (n, t) => setLavora(`Preparo il backup: ${n} di ${t} immagini`)), r = await salvaFile(b, `Life_is_Framed_${oggi()}.lifeframed`); cambiaPreferenze({ ultimoBackup: Date.now() }); avvisa(`Backup di ${peso(b.size)} salvato in ${r.dove}`); } catch (e) { segnalaErrore(e, 'Non sono riuscito a fare il backup.'); } finally { setLavora(''); } };
  const apri = async (f: File): Promise<void> => { setLavora('Controllo il file…'); try { setA(await leggiBackup(f)); } catch (e) { segnalaErrore(e, 'Non riesco a leggere il backup.'); } finally { setLavora(''); } };
  const applica = async (come: 'unisci' | 'sostituisci'): Promise<void> => {
    if (come === 'sostituisci' && !(await conferma({ titolo: 'Sostituire tutto quello che c’è adesso?', testo: 'Progetti, diario, collezione e preferenze di questo dispositivo vengono cancellati e rimpiazzati con il contenuto del backup.', si: 'Sostituisci tutto', pericolo: true }))) return;
    const b = a!; setA(null); setLavora('Ripristino…'); try { const n = await b.applica(come); await caricaPreferenze(); await caricaLibreria(); conta(); avvisa(n.scritti ? 'Ripristino completato' : 'Avevi già tutto quello che c’è nel backup'); } catch (e) { segnalaErrore(e, 'Il ripristino non è riuscito: i dati di prima sono ancora al loro posto.'); } finally { setLavora(''); }
  };
  const cancella = async (): Promise<void> => { const t = await chiediTesto('Cancellare tutti i dati?', '', { nome: 'Scrivi CANCELLA per confermare', si: 'Cancella tutto', testo: 'Progetti, foto importate, diario, collezione e preferenze spariscono da questo dispositivo, senza possibilità di recupero. Fai prima un backup.' }); if (t?.trim().toUpperCase() !== 'CANCELLA') { if (t) avvisa('Non ho cancellato niente.'); return; } try { if (nativo) await togliSecondaCopia(); await svuotaTutto(); await caches.delete('lif-condivisi').catch(() => false); location.hash = '/'; location.reload(); } catch (e) { segnalaErrore(e); } };
  const q = s && s.totale ? Math.min(100, (s.usato / s.totale) * 100) : 0;
  return (
    <div className="gruppi-impostazioni">
      <section><h2>Backup</h2><p>Un solo file con tutto: progetti, foto, diario, collezione, libreria e preferenze. Mettilo dove vuoi, anche su un altro dispositivo.</p><div className="riga capo"><button type="button" className="p primo" disabled={!!lavora} onClick={() => void salva()}><HardDriveDownload size={18} />Fai un backup</button><button type="button" className="p" disabled={!!lavora} onClick={() => file.current?.click()}><FileUp size={18} />Ripristina</button><input ref={file} type="file" hidden accept=".lifeframed,application/zip" aria-label="File di backup" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void apri(f); }} /></div><p className="tenue" role="status">{lavora || (p.ultimoBackup ? `Ultimo backup: ${fa(p.ultimoBackup)}.` : 'Non hai ancora fatto un backup da questo dispositivo.')}</p></section>
      {nativo && <SecondaCopia />}
      <section><h2>Spazio</h2>{s ? <><div className="barra-avanti" role="img" aria-label={`Usati ${peso(s.usato)} di ${peso(s.totale)}`}><i style={{ width: `${Math.max(q, 0.6)}%` }} /></div><p>{peso(s.usato)} usati. Il browser concede fino a {peso(s.totale)}.</p><p className="tenue">{nativo ? 'I dati stanno nella memoria privata dell’app.' : s.persistente ? <><ShieldCheck size={15} style={{ verticalAlign: '-2px' }} /> I dati sono protetti: il browser non li cancella da solo.</> : 'Se il dispositivo resta senza spazio, il browser potrebbe cancellare i dati dei siti.'}</p></> : <p className="tenue">Il browser non dice quanto spazio c’è.</p>}<div className="riga capo">{s && !s.persistente && !nativo && <button type="button" className="p piccolo" onClick={() => void rendiPersistente().then((si) => { conta(); avvisa(si ? 'Dati protetti' : 'Il browser per ora non lo permette. Installare l’app o usarla spesso aiuta.'); })}>Proteggi i dati</button>}<button type="button" className="p piccolo" onClick={() => void pulisciRisorse(0).then((r) => { conta(); avvisa(!r ? 'Per ora le lascio: c’è una scena o una bozza aperta in un’altra scheda, o qualcosa che puoi ancora annullare. Riprova tra poco.' : r.tolte ? `${r.tolte === 1 ? 'Tolta un’immagine' : `Tolte ${r.tolte} immagini`} che non usavi più (${peso(r.byte)})` : 'Non c’è niente da togliere', r ? {} : { dura: 7000 }); }).catch((e: unknown) => segnalaErrore(e))}>Togli le foto non usate</button></div></section>
      <section><h2>Dove sono i tuoi dati</h2><p>Tutto resta in questo {nativo ? 'telefono' : 'browser'}. Non c’è un account, non c’è un server: le foto non partono mai da qui, e nemmeno noi possiamo vederle. Per questo il backup è importante.</p></section>
      <section><h2>Cancella tutto</h2><button type="button" className="p pericolo" onClick={() => void cancella()}><Trash2 size={17} />Cancella tutti i dati</button></section>
      {a && <Finestra titolo="Che cosa c’è nel file" nome="ripristino" chiudi={() => setA(null)} piede={<>{a.tipo === 'completo' && <button type="button" className="p vuoto" style={{ marginRight: 'auto' }} onClick={() => void applica('sostituisci')}>Sostituisci tutto</button>}<button type="button" className="p vuoto" onClick={() => setA(null)}>Annulla</button><button type="button" className="p primo" onClick={() => void applica('unisci')}>Aggiungi ai miei dati</button></>}><div className="colonna"><p className="tenue">{a.tipo === 'completo' ? 'Backup completo' : a.tipo === 'progetto' ? 'Un progetto' : 'Un pacchetto della Libreria'}{a.creato ? ` del ${new Date(a.creato).toLocaleDateString('it', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}, fatto con la versione {a.app || 'sconosciuta'}.</p><ul className="lista-semplice">{(Object.entries(a.conteggi) as [NomeTabella, number][]).filter(([k]) => NOMI_DATI[k]).map(([k, n]) => <li key={k}><span>{NOMI_DATI[k]![n === 1 ? 0 : 1]}</span><strong>{n}</strong></li>)}<li><span>{a.foto === 1 ? 'foto' : 'foto'}</span><strong>{a.foto}</strong></li></ul>{a.scartate > 0 && <p className="tenue">{a.scartate === 1 ? 'Una riga rovinata è stata lasciata fuori.' : `${a.scartate} righe rovinate sono state lasciate fuori.`}</p>}<p className="tenue">«Aggiungi ai miei dati» tiene, per ogni cosa, la versione modificata più di recente.</p></div></Finestra>}
    </div>
  );
}

/** Solo nell'app Android: una copia che si tiene da sola, fuori dall'archivio della WebView. */
function SecondaCopia(): ReactElement {
  const { secondaCopia } = usePreferenze(), c = useSyncExternalStore(quandoCambiaCopia, statoCopia);
  const cambia = (si: boolean): void => { cambiaPreferenze({ secondaCopia: si }); if (si) programmaCopia(); else void togliSecondaCopia().catch((e: unknown) => segnalaErrore(e, 'Non riesco a togliere la copia.')); };
  return <section><h2>Seconda copia</h2><Levetta nome="Tieni una seconda copia dei dati" spiega="Si aggiorna da sola e resta dentro l’app. Se Android svuota l’archivio perché la memoria è piena, all’avvio riprendi da qui. Occupa quanto le tue foto e sparisce se disinstalli l’app: non sostituisce il backup." attiva={secondaCopia} cambia={cambia} />{secondaCopia && <p className="tenue" role="status">{c.errore ? `L’ultima copia non è riuscita: ${c.errore}` : c.quando ? `Aggiornata ${fa(c.quando)}, ${peso(c.byte)}.` : 'La prima copia si fa tra poco.'}</p>}</section>;
}

// ── Informazioni ────────────────────────────────────────────────────────────────────────────────────────────

/** I testi viaggiano con l'app: si leggono anche senza rete. */
function Licenze({ chiudi }: { chiudi: () => void }): ReactElement {
  const [t, setT] = useState('');
  useEffect(() => { void Promise.all(['licenze.txt', 'font/LICENZE.txt'].map(async (f) => { const r = await fetch(new URL(f, document.baseURI)); if (!r.ok) throw new Error(`Risposta ${r.status}`); return r.text(); })).then((x) => setT(x.join('\n\n\n')), (e: unknown) => segnalaErrore(e, 'Non riesco ad aprire le licenze.')); }, []);
  return <Finestra titolo="Licenze" ampia chiudi={chiudi}><pre className="licenze">{t || 'Un attimo…'}</pre></Finestra>;
}

function Informazioni(): ReactElement {
  const [licenze, setLicenze] = useState(false), { links } = useLink(), pronta = useSyncExternalStore(quandoCambiaInstalla, siPuoInstallare), android = /Android/i.test(navigator.userAgent), ios = /iPhone|iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const copia = async (): Promise<void> => { try { await navigator.clipboard.writeText(await report()); avvisa('Report copiato: incollalo nella segnalazione'); } catch (e) { segnalaErrore(e, 'Non riesco a copiare.'); } }, L = ({ v, testo }: { v: (typeof links)['kofi']; testo: string }): ReactElement | null => (v.enabled ? <a href={v.url} target="_blank" rel="noopener noreferrer">{testo}</a> : null);
  return (
    <div className="gruppi-impostazioni">
      <section><h2>Life is Framed {VERSIONE}</h2><p>Trasforma le tue foto in scene di un’avventura narrativa: contorni disegnati a mano, nomi, azioni, dialoghi, pagine di diario. Più uno scaffale per i giochi che hai amato.</p><div className="riga capo"><Aggiornamento className="p primo" /><button type="button" className="p" onClick={() => void copia()}><ClipboardCopy size={17} />Copia il report diagnostico</button></div><p className="tenue">Il report contiene versione, browser, spazio e ultimi errori. Niente titoli, testi, foto o luoghi.</p></section>
      {!installata() && <section><h2>Sul tuo dispositivo</h2>{pronta ? <><p>Installata, l’app si apre da sola in una finestra e funziona anche senza rete.</p><button type="button" className="p primo" style={{ justifySelf: 'start' }} onClick={() => void installa().then((si) => { if (si) avvisa('Installata'); })}><Download size={17} />Installa l’app</button></> : ios ? <p>Su iPhone e iPad: apri il menu Condividi di Safari e scegli «Aggiungi alla schermata Home».</p> : <p>Dal menu del browser scegli «Installa app» o «Aggiungi a schermata Home»: funziona anche senza rete.</p>}{android && <p className="tenue">C’è anche il <button type="button" className="link" onClick={() => apriLink(APK)}>pacchetto APK</button>, da installare a mano.</p>}</section>}
      <Sostegno />
      <section><h2>Collegamenti</h2><p className="collegamenti"><L v={links.discord} testo="Discord" /><L v={links.github} testo="Codice sorgente" /><L v={links.changelog} testo="Novità delle versioni" /><L v={links.documentation} testo="Guida" /><L v={links.bugs} testo="Segnala un problema" /><L v={links.ideas} testo="Proponi un’idea" /></p></section>
      <section><h2>Chiarezza</h2><p>Life is Framed è un progetto gratuito fatto da appassionati, ispirato alle avventure narrative e in particolare a Life is Strange. Non è affiliato, sponsorizzato o approvato da Square Enix, Dontnod Entertainment o Deck Nine. Life is Strange è un marchio di Square Enix.</p><p>Contorni, tasti, adesivi, carte, modelli e scena iniziale sono originali: l’app non contiene immagini, loghi, musiche o testi presi dai giochi. Le copertine della Collezione le aggiungi tu.</p></section>
      <section><h2>Licenze</h2><p>Codice con licenza MIT. Font con SIL Open Font License o Apache 2.0. Icone Lucide (ISC). Mappa Natural Earth (pubblico dominio). Rete U²-Net per la selezione automatica (Apache 2.0). Foto d’esempio in pubblico dominio o CC0: il gatto di Stéfan van der Walt, il caffè di Rachel Michetti.</p><button type="button" className="p piccolo" style={{ justifySelf: 'start' }} onClick={() => setLicenze(true)}>Leggi tutte le licenze</button>{licenze && <Licenze chiudi={() => setLicenze(false)} />}</section>
    </div>
  );
}
