// L'editor: barra in alto, cassetti a sinistra, scena al centro, proprietà e livelli a destra. Sul telefono i pannelli salgono dal basso.
import { PrimaVolta } from '../guide/PrimaVolta.tsx';
import { useCallback, useEffect, useRef, useState, type ReactElement, type RefObject } from 'react';
import { ArrowLeft, Check, CircleAlert, Contrast, Copy, Crop, Download, EllipsisVertical, FlipHorizontal2, Keyboard, Layers, Maximize, Minus, Pause, Play, Plus, Redo2, RotateCcw, RotateCw, SlidersHorizontal, Sparkles, Trash2, Undo2, X } from 'lucide-react';
import { leggiCronologia } from '../../dati/cronologia.ts';
import { apriProgetto, migra, versioniDi, rinnova } from '../../dati/progetti.ts';
import { metti, tutti } from '../../dati/db.ts';
import { salvaTela } from '../../dati/risorse.ts';
import { rendiPagina, scalaOriginale } from '../../esporta/rendi.ts';
import { modello } from '../../modelli/modelli.ts';
import { senzaFoto, soloOriginale } from '../../modelli/pagine.ts';
import { siMuove } from '../../modelli/operazioni.ts';
import { componente } from '../../modelli/componenti.ts';
import { conPreset, PRESET } from '../../modelli/preset.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Elemento, ElFoto, Id, Pagina, Progetto } from '../../nucleo/tipi.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore } from '../avvisi.tsx';
import { Attesa, Campo, CampoEtichette, fa, Finestra, Invito, Menu, Scelte, Tendina, Testo, Area, immaginiTra, leggiFoto } from '../comuni.tsx';
import { crea } from '../nuovi.ts';
import { apriEditore, lasciaEditore } from '../aperto.ts';
import { impostaGuardia, parametro, vai } from '../percorso.ts';
import { elimina } from '../pezzi.tsx';
import { usePreferenze, useTabella, useTelefono, useStabile, useTrattieniFoto } from '../usa.ts';
import { apriAssistente, useAssistenteAperto } from '../assistente/porta.ts';
import { aggiungiFoto, cambiaModalita, CASSETTI, Contenuto, MODI, OpzioniMatita } from './Cassetti.tsx';
import { usaComponente, usaVoce } from './Componenti.tsx';
import { Cronologia, Livelli } from './Livelli.tsx';
import { Collegati } from '../collegati.tsx';
import { Esplora } from './Esplora.tsx';
import { Montaggio } from './Montaggio.tsx';
import { Esporta } from './Esporta.tsx';
import { prendiRifai } from './rifai.ts';
import { Striscia } from './Pagine.tsx';
import { giraFoto, Proprieta, scriviTesto } from './Proprieta.tsx';
import { COMANDI, scritti, tastiDi, useTastiera } from './scorciatoie.ts';
import { InvitoAutomatico } from './Automatica.tsx';
import { NOMI_STRUMENTI, OpzioniStrumento, SoggettiDaScegliere } from './Selezione.tsx';
import { CtxEditor, DI_MASCHERA, Editore, useEditore, usePagina, useStato, type NomeCassetto } from './stato.ts';
import { IncollaStile } from './Stile.tsx';
import { Tavolo } from './tavolo.ts';
import './editor.css';
import { eNomeDato, linguaApp, t, tn } from '../../nucleo/lingue.ts';

export function PaginaEditor({ id, pagina }: { id: Id; pagina: number }): ReactElement {
  useTrattieniFoto(); // «Annulla» può richiamare foto e selezioni che il progetto salvato non cita più
  const [ed, setEd] = useState<Editore | null>(null), [errore, setErrore] = useState('');
  useEffect(() => {
    let vivo = true, mio: Editore | null = null;
    void apriProgetto(id).then(async (p) => {
      const prima = p && vivo ? await leggiCronologia(p).catch(() => null) : null;
      if (!vivo) return;
      if (!p) { setErrore('Questo progetto non c’è più. Forse è stato eliminato, o è su un altro dispositivo.'); return; }
      mio = new Editore(p, pagina, prima); mio.segnaPosizione();
      const due = mio.pagina.elementi.find((e) => e.tipo === 'confronto'); if (due) mio.scegli([due.id]); // in un prima e dopo si lavora sul confronto: i suoi comandi sono già lì
      const c = parametro('apri'); if (c && CASSETTI.some((x) => x.v === c)) { if (matchMedia('(max-width: 820px)').matches) mio.imposta({ strumento: c === 'soggetti' ? 'guidata' : c === 'disegna' ? 'disegna' : 'seleziona', ...(c === 'soggetti' ? {} : { cassetto: c as NomeCassetto, foglio: 'cassetto' as const }) }); else mio.imposta({ cassetto: c as NomeCassetto, strumento: c === 'soggetti' ? 'guidata' : c === 'disegna' ? 'disegna' : 'seleziona' }); }
      const porta = parametro('metti'); if (c || porta) history.replaceState(null, '', location.hash.split('?')[0]); // vale solo per questa apertura: ricaricando la pagina non si ripete
      if (porta) { const e = mio; requestAnimationFrame(() => requestAnimationFrame(() => void portaDentro(e, porta))); }
      impostaGuardia(async () => { await mio!.chiudi(); if (!mio!.daSalvare) return true; const esci = await conferma({ titolo: 'Uscire senza salvare?', testo: `Le ultime modifiche non sono state scritte. ${mio!.stato.errore}`, si: 'Esci lo stesso', no: 'Resta qui', pericolo: true }); if (!esci) mio!.chiuso = false; return esci; });
      setEd(mio); apriEditore(mio);
    }).catch((e: unknown) => { if (vivo) setErrore((e as Error).message); });
    return () => { vivo = false; impostaGuardia(null); apriEditore(null); void mio?.chiudi(); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps -- la pagina iniziale conta solo all'apertura
  if (errore) return <Invito disegno="nuvola" titolo="Non riesco ad aprirlo" azioni={<button type="button" className="p primo" onClick={() => vai('/')}>Torna alla Home</button>}>{errore}</Invito>;
  if (!ed) return <Attesa testo="Apro il progetto…" />;
  return <CtxEditor.Provider value={ed}><Banco key={ed.stato.progetto.id} /></CtxEditor.Provider>;
}

/** Arrivo dalla Libreria: mette nella scena il pezzo o l'atmosfera scelti. */
async function portaDentro(ed: Editore, chiave: string): Promise<void> {
  const mia = chiave.startsWith('mio:') ? (await tutti('libreria')).find((v) => v.id === chiave.slice(4)) : undefined, preset = chiave.startsWith('preset:') ? PRESET.find((x) => x.id === chiave.slice(7)) : undefined, c = componente(chiave), at = preset ? { nome: preset.nome, v: preset.valori } : mia?.tipo === 'preset' ? { nome: mia.nome, v: mia.dati } : null;
  if (at) { const f = ed.fotoAttiva; if (!f?.risorsa) { avvisa('Aggiungi una foto: poi trovi l’atmosfera nel cassetto Atmosfera.'); ed.apri('foto'); return; } ed.cambia<ElFoto>(`Atmosfera «${at.nome}»`, (q) => ({ ...q, regolazioni: conPreset(q.regolazioni, at.v) }), null, [f.id]); ed.apri('atmosfera'); } else if (mia) usaVoce(ed, mia); else if (c) usaComponente(ed, c);
}

function Banco(): ReactElement {
  const ed = useEditore(), telefono = useTelefono(), cassetto = useStato((s) => s.cassetto), foglio = useStato((s) => s.foglio), scheda = useStato((s) => s.scheda), pr = useStato((s) => s.progetto), indice = useStato((s) => s.indice), stato = useStato((s) => s.salvataggio), strumentoOra = useStato((s) => s.strumento);
  const [rifai] = useState(() => prendiRifai(pr.id)), [esporta, setEsporta] = useState(!!rifai), [monta, setMonta] = useState(false), [vede, setVede] = useState<'scena' | 'storia' | null>(null), [incolla, setIncolla] = useState(false), [aiuto, setAiuto] = useState(false), [versioni, setVersioni] = useState(false), [dati, setDati] = useState(false), multipla = pr.pagine.length > 1 || pr.tipo !== 'scena';
  useTastiera(ed, { esporta: () => setEsporta(true), anteprima: () => setVede('scena'), incollaStile: () => setIncolla(true), aiuto: () => setAiuto(true) });

  useEffect(() => {
    const via = (): void => { if (document.visibilityState === 'hidden') { void ed.salva(); ed.segnaPosizione(); } }, prima = (e: BeforeUnloadEvent): void => { if (ed.daSalvare) { void ed.salva(); e.preventDefault(); } };
    document.addEventListener('visibilitychange', via); addEventListener('pagehide', via); addEventListener('beforeunload', prima);
    return () => { document.removeEventListener('visibilitychange', via); removeEventListener('pagehide', via); removeEventListener('beforeunload', prima); };
  }, [ed]);
  // I nomi che si correggono si tengono a mente, se il riconoscimento è acceso: il pezzo che lo fa si carica solo allora
  const { ai, nomiMiei } = usePreferenze(); useEffect(() => { if (!ai || !nomiMiei) return; let via: (() => void) | undefined, vivo = true; void import('./nomi.ts').then((m) => { if (vivo) via = m.osservaNomi(ed); }).catch(() => { /* senza rete i nomi non si imparano, il resto funziona */ }); return () => { vivo = false; via?.(); }; }, [ed, ai, nomiMiei]);
  // Tasto indietro del telefono: prima si chiude ciò che è aperto sopra la scena
  const indietro = useStabile((e: Event): void => { if (document.querySelector('dialog[open], .menu, .a-tutto-schermo')) return; const st = ed.stato; if (st.foglio) { ed.imposta({ foglio: null }); e.preventDefault(); } else if (st.strumento !== 'seleziona') { ed.usa('seleziona'); e.preventDefault(); } else if (st.scelti.length) { ed.scegli([]); e.preventDefault(); } });
  useEffect(() => { document.addEventListener('indietro', indietro); return () => document.removeEventListener('indietro', indietro); }, [indietro]);
  const importa = useCallback(async (file: File[]): Promise<void> => { const v = await leggiFoto(file); if (v.length) aggiungiFoto(ed, v); }, [ed]);
  const incollaEvento = useStabile((e: ClipboardEvent): void => { if ((e.target as HTMLElement).matches?.('input, textarea') || document.querySelector('dialog[open]')) return; const f = immaginiTra(e.clipboardData?.files); if (f.length) { e.preventDefault(); void importa(f); } else if (Editore.appunti) { e.preventDefault(); ed.incolla(); } });
  useEffect(() => { document.addEventListener('paste', incollaEvento); return () => document.removeEventListener('paste', incollaEvento); }, [incollaEvento]);

  useEffect(() => { const f = (): void => setEsporta(true); document.addEventListener('lif:esporta', f); return () => document.removeEventListener('lif:esporta', f); }, []); // lo chiede l'assistente
  useEffect(() => { const f = (): void => setMonta(true); document.addEventListener('lif:montaggio', f); return () => document.removeEventListener('lif:montaggio', f); }, []);
  const c = CASSETTI.find((x) => x.v === cassetto), barra = useRef<HTMLElement>(null);
  // Il cassetto può aprirsi anche da un altro punto dell'app: la barra lo porta in vista
  useEffect(() => { barra.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [cassetto, foglio, telefono]);
  const comandi = [
    { nome: 'Montaggio: tempi, camera e suoni', fai: () => setMonta(true) }, { nome: 'Dati del progetto', fai: () => setDati(true) }, { nome: 'Versioni precedenti', fai: () => setVersioni(true) }, { nome: 'Salva come modello', fai: () => void salvaModello(ed) }, { nome: 'Salva una copia', fai: () => void copiaProgetto(ed) }, { nome: 'Prima e dopo: foto e scena', fai: () => void primaDopo(ed) }, { nome: 'Elimina il progetto', icona: <Trash2 size={17} />, pericolo: true, fai: () => void eliminaQuesto(ed) }, null,
    { nome: 'Adatta alla finestra', fai: () => ed.tavolo?.adatta(), tasti: scritti(tastiDi(COMANDI.find((x) => x.id === 'adatta')!)) }, { nome: 'Scorciatoie da tastiera', icona: <Keyboard size={17} />, fai: () => setAiuto(true) },
  ];
  return (
    <div className={`editor${telefono ? ' telefono' : ''}${c && !telefono ? ' con-cassetto' : ''}${multipla ? ' con-striscia' : ''}`}>
      <header className="barra">
        <button type="button" className="pi" aria-label="Chiudi l’editor" title="Torna indietro" onClick={() => vai(pr.tipo === 'scena' ? '/' : ['album', 'cartolina', 'collage', 'muro'].includes(pr.tipo) ? '/diario' : '/studio')}><ArrowLeft size={20} /></button>
        <div className="intesta"><input className="titolo-progetto" aria-label="Titolo del progetto" value={pr.titolo} maxLength={120} onFocus={(e) => { if (eNomeDato(pr.titolo, 'Senza titolo')) e.target.select(); }} onChange={(e) => ed.modificaProgetto('Titolo', (q) => ({ ...q, titolo: e.target.value }), undefined, 'titolo')} onBlur={(e) => { if (!e.target.value.trim()) ed.modificaProgetto('Titolo', (q) => ({ ...q, titolo: 'Senza titolo' }), undefined, 'titolo'); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /><StatoSalvataggio /></div>
        {!telefono && <div className="modi"><Scelte etichetta="Modalità" valore={pr.pagine[indice]!.modo} cambia={(m) => cambiaModalita(ed, m)} voci={MODI} /></div>}
        <div className="riga azioni-barra">
          <Annulla /><ApriAssistente />
          {!telefono && <><BottoneConfronto /><button type="button" className="p vuoto" onClick={() => setVede('scena')}><Play size={17} />Anteprima</button></>}
          <Menu etichetta="Altro" className="pi" voci={telefono ? [{ nome: 'Anteprima a tutto schermo', icona: <Play size={17} />, fai: () => setVede('scena') }, { nome: ed.stato.confronto ? 'Torna alla scena' : 'Vedi la foto originale', icona: <Contrast size={17} />, fai: () => ed.imposta({ confronto: !ed.stato.confronto }) }, null, ...MODI.map((m) => ({ nome: `Modalità ${m.nome.toLowerCase()}`, spento: pr.pagine[indice]!.modo === m.v, fai: () => cambiaModalita(ed, m.v) })), null, ...comandi.filter((x) => !x || !('icona' in x))] : comandi}><EllipsisVertical size={20} /></Menu>
          <button type="button" className={telefono ? 'pi pieno' : 'p primo'} aria-label="Esporta" onClick={() => setEsporta(true)}><Download size={18} />{!telefono && 'Esporta'}</button>
        </div>
      </header>
      {stato === 'conflitto' && <Conflitto />}
      <nav ref={barra} className="cassettiera" aria-label="Strumenti">{CASSETTI.map((x) => <button key={x.v} type="button" data-cassetto={x.v} title={x.titolo} aria-pressed={cassetto === x.v && (!telefono || foglio === 'cassetto')} onClick={() => { const chiude = cassetto === x.v && (!telefono || foglio === 'cassetto'); ed.apri(x.v); if (x.v === 'soggetti' && !chiude && !DI_MASCHERA.has(ed.stato.strumento)) ed.usa('guidata'); }}>{x.icona}<span>{x.nome}</span></button>)}</nav>
      {!telefono && c && <aside className="cassetto" aria-label={c.titolo}><header><h2>{c.titolo}</h2><button type="button" className="pi mini" aria-label="Chiudi il cassetto" onClick={() => ed.apri(null)}><X size={18} /></button></header>{/* ogni cassetto si apre dall’inizio, non da dove si era arrivati in quello prima */}<div key={c.v} className="scorre"><PrimaVolta chiave={c.v} /><Contenuto c={c.v} /></div></aside>}
      <Palco importa={importa} />
      {!telefono && <aside className="pannello" aria-label="Proprietà e livelli"><div className="schede" role="tablist">{([['proprieta', 'Proprietà'], ['livelli', 'Livelli'], ['cronologia', 'Cronologia']] as const).map(([v, nome]) => <button key={v} type="button" role="tab" aria-selected={scheda === v} onClick={() => ed.imposta({ scheda: v })}>{nome}</button>)}</div><div className="scorre">{scheda === 'proprieta' ? <Proprieta /> : scheda === 'livelli' ? <Livelli /> : <Cronologia />}</div></aside>}
      {telefono && !foglio && strumentoOra !== 'ritaglia' && <div className="riga-bassa"><BarraBassa /></div>}
      {telefono && foglio && <aside className="foglio-basso" aria-label={foglio === 'cassetto' ? c?.titolo ?? 'Strumenti' : foglio === 'livelli' ? 'Livelli' : 'Proprietà'}><header><h2>{foglio === 'cassetto' ? c?.titolo : foglio === 'livelli' ? 'Livelli' : 'Proprietà'}</h2><button type="button" className="p piccolo" onClick={() => ed.imposta({ foglio: null })}><Check size={16} />Fatto</button></header><div key={foglio === 'cassetto' ? c?.v : foglio} className="scorre">{foglio === 'cassetto' && c ? <><PrimaVolta chiave={c.v} /><Contenuto c={c.v} /></> : foglio === 'livelli' ? <Livelli /> : <Proprieta />}</div></aside>}
      {multipla && !(telefono && foglio) && <div className="fila-pagine"><Striscia /></div>}
      {esporta && <Esporta progetto={ed.stato.progetto} indice={indice} chiudi={() => setEsporta(false)} rifai={rifai} />}
      {monta && <Montaggio chiudi={() => setMonta(false)} />}
      {vede && <Esplora progetto={pr} indice={indice} storia={vede === 'storia'} chiudi={() => setVede(null)} />}
      {incolla && <IncollaStile chiudi={() => setIncolla(false)} />}
      {aiuto && <Finestra titolo="Scorciatoie da tastiera" ampia chiudi={() => setAiuto(false)} piede={<a className="p" href="#/impostazioni/scorciatoie">Personalizzale</a>}><ListaScorciatoie /></Finestra>}
      {versioni && <Versioni chiudi={() => setVersioni(false)} />}
      {dati && <DatiProgetto chiudi={() => setDati(false)} />}
    </div>
  );
}

export function ListaScorciatoie(): ReactElement {
  const g = [...new Set(COMANDI.map((c) => c.gruppo))];
  return <div className="scorciatoie">{g.map((x) => <section key={x}><h3 className="titoletto">{x}</h3><dl>{COMANDI.filter((c) => c.gruppo === x).map((c) => <div key={c.id}><dt>{c.nome}</dt><dd><kbd>{scritti(tastiDi(c))}</kbd></dd></div>)}</dl></section>)}<section><h3 className="titoletto">Tastiera, mouse e dita</h3><dl>{[['Passa da un elemento all’altro', 'Tab, sulla scena'], ['Modifica l’elemento scelto', 'Invio, sulla scena'], ['Zoom', 'Ctrl + rotella, o due dita'], ['Sposta la vista', 'Spazio + trascina, rotella, due dita'], ['Scegli ciò che sta sotto', 'Alt + clic'], ['Aggiungi alla scelta', 'Maiusc + clic'], ['Senza agganci', 'Ctrl mentre trascini'], ['Nome e freccia insieme', 'Alt mentre trascini un nome'], ['Sposta con le frecce', '↑ ↓ ← →, con Maiusc di 10'], ['Vai da qualche parte, o chiedi', scritti('Ctrl+K')]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd className="tenue">{b}</dd></div>)}</dl></section></div>;
}

function StatoSalvataggio(): ReactElement {
  const ed = useEditore(), s = useStato((x) => x.salvataggio);
  if (s === 'errore') return <button type="button" className="stato-salva male" onClick={() => { ed.imposta({ salvataggio: 'attesa' }); void ed.salva(); }}><CircleAlert size={13} />Non salvato, riprova</button>;
  return <span className="stato-salva" role="status">{s === 'salvato' ? 'Salvato' : s === 'conflitto' ? 'In pausa' : 'Salvo…'}</span>;
}

/** L'assistente prende il posto delle proprietà: la scena resta dov'è. */
function ApriAssistente(): ReactElement | null { const on = useAssistenteAperto(), { assistente } = usePreferenze(); return assistente.acceso ? <button type="button" className="pi" data-guida="assistente" aria-pressed={on} aria-label="Assistente" title="Assistente" onClick={() => apriAssistente(!on)}><Sparkles size={19} /></button> : null; }

function Annulla(): ReactElement {
  const ed = useEditore(); useStato((s) => s.passo); useStato((s) => s.passi);
  return <><button type="button" className="pi" data-guida="annulla" aria-label={t('Annulla¦passo')} title={ed.storia.puoAnnullare ? `Annulla: ${ed.storia.prossimoAnnulla}` : 'Niente da annullare'} disabled={!ed.storia.puoAnnullare} onClick={() => ed.annulla()}><Undo2 size={19} /></button><button type="button" className="pi" aria-label="Ripeti" title={ed.storia.puoRipetere ? `Ripeti: ${ed.storia.prossimoRipeti}` : 'Niente da ripetere'} disabled={!ed.storia.puoRipetere} onClick={() => ed.ripeti()}><Redo2 size={19} /></button></>;
}
function BottoneConfronto(): ReactElement { const ed = useEditore(), on = useStato((s) => s.confronto); return <button type="button" className="pi" aria-pressed={on} aria-label="Vedi la foto originale" title="Prima e dopo: vedi la foto originale" onClick={() => ed.imposta({ confronto: !on })}><Contrast size={19} /></button>; }

// ── La scena ────────────────────────────────────────────────────────────────────────────────────────────────

function Palco({ importa }: { importa: (f: File[]) => Promise<void> }): ReactElement {
  const ed = useEditore(), telefono = useTelefono(), r = useRef<HTMLDivElement>(null), a = useRef<HTMLCanvasElement>(null), b = useRef<HTMLCanvasElement>(null), comandi = useRef<HTMLDivElement>(null), zoom = useStato((s) => s.vista.zoom), strumento = useStato((s) => s.strumento), occupato = useStato((s) => s.occupato), ferma = useStato((s) => s.ferma), confronto = useStato((s) => s.confronto), cassetto = useStato((s) => s.cassetto), p = usePagina(), [sopra, setSopra] = useState(false);
  useEffect(() => {
    const t = new Tavolo(ed, r.current!, a.current!, b.current!); t.volante = comandi.current; ed.tavolo = t;
    t.quandoDoppio = (e, tastiera) => { if (ed.telefono) ed.imposta({ foglio: 'proprieta' }); else ed.imposta({ scheda: 'proprieta' }); if (e.tipo !== 'foto' || tastiera) scriviTesto(tastiera); };
    (window as { __lif?: unknown }).__lif = { ed, t }; // appiglio per le prove automatiche e per la diagnostica: niente dati, solo l'oggetto già in pagina
    return () => { t.distruggi(); ed.tavolo = null; };
  }, [ed]);
  // Il bordo del fuoco si mostra solo a chi arriva qui con la tastiera, non a chi clicca e poi usa una scorciatoia
  const segnaScena = (si: boolean): void => { r.current?.toggleAttribute('data-tastiera', si); };
  const maschera = DI_MASCHERA.has(strumento), vuota = !p.elementi.length, aiuto = NOMI_STRUMENTI.get(strumento)?.aiuto, m = useStato((s) => s.maschera.guida);
  return (
    <main className="palco">
      <div ref={r} className="piano" tabIndex={0} role="application" aria-label="Scena. Tab passa da un elemento all’altro, le frecce lo spostano, Invio apre le sue proprietà, F6 porta ai comandi." onFocus={(e) => segnaScena(e.target === e.currentTarget && e.currentTarget.matches(':focus-visible'))} onBlur={() => segnaScena(false)} onPointerDownCapture={() => segnaScena(false)} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setSopra(true); } }} onDragLeave={() => setSopra(false)} onDrop={(e) => { e.preventDefault(); setSopra(false); const f = immaginiTra(e.dataTransfer.files); if (f.length) void importa(f); else avvisa('Qui si possono trascinare solo immagini.'); }}>
        <canvas ref={a} className="tela-pagina" role="img" aria-label={`Scena «${p.nome}», ${p.elementi.length === 1 ? 'un elemento' : `${p.elementi.length} elementi`}`} /><canvas ref={b} className="tela-aiuti" aria-hidden="true" />
        <Voce />
        {!telefono && <Volante r={comandi} />}
        {vuota && <div className="sopra-palco vuoto-palco"><p className="mano">Trascina qui una foto</p><p className="tenue">oppure aggiungila dal cassetto Foto</p></div>}
        {sopra && <div className="lascia"><p className="mano">Lasciala qui</p></div>}
        {occupato && <div className="occupato" role="status"><span className="giro" />{occupato}{ferma && <button type="button" className="p piccolo" onClick={ferma}>Interrompi</button>}</div>}
        <InvitoAutomatico />
        {confronto && <button type="button" className="sopra-palco pillola" onClick={() => ed.imposta({ confronto: false })}>Foto originale. Tocca per tornare alla scena</button>}
        {maschera && !confronto && !occupato && aiuto && !telefono && cassetto !== 'soggetti' && <p className="pillola consiglio">{strumento === 'guidata' && m === 'si' ? 'Passa sopra le parti che mancano' : strumento === 'guidata' && m === 'no' ? 'Passa sopra le parti di troppo' : aiuto}</p>}
        {strumento === 'fuoco' && <div className="sopra-palco pillola">Trascina il punto di fuoco, o il suo bordo<button type="button" className="p piccolo" onClick={() => ed.usa('seleziona')}>Fatto</button></div>}
        {strumento === 'ritaglia' && <BarraRitaglio />}
      </div>
      {!telefono && strumento !== 'ritaglia' && <div className="zoom"><button type="button" className="pi mini" aria-label="Riduci" onClick={() => ed.tavolo?.zooma(zoom / 1.25)}><Minus size={16} /></button><button type="button" className="quota" title="Dimensioni reali" onClick={() => ed.tavolo?.zooma(1)}>{Math.round(zoom * 100)}%</button><button type="button" className="pi mini" aria-label="Ingrandisci" onClick={() => ed.tavolo?.zooma(zoom * 1.25)}><Plus size={16} /></button><button type="button" className="pi mini" aria-label="Adatta alla finestra" title="Adatta alla finestra" onClick={() => ed.tavolo?.adatta()}><Maximize size={16} /></button>{siMuove(p) && <Movimento />}</div>}
    </main>
  );
}

/** Duplica ed elimina, attaccati a ciò che è scelto. Sul telefono ci pensa la barra in basso. */
function Volante({ r }: { r: RefObject<HTMLDivElement | null> }): ReactElement {
  const ed = useEditore(); useStato((s) => s.scelti); usePagina(); const l = ed.sceltiEl, uno = l.length === 1 ? l[0]! : null, che = uno ? `«${uno.nome}»` : `${l.length} elementi`;
  return <div ref={r} className="sopra-palco volante" role="toolbar" aria-label="Azioni sulla selezione" hidden>{!(uno?.tipo === 'foto' && uno.principale) && <button type="button" className="pi mini" aria-label={`Duplica ${che}`} title="Duplica" onClick={() => ed.duplica()}><Copy size={17} /></button>}<button type="button" className="pi mini via" aria-label={`Elimina ${che}`} title="Elimina (Canc)" onClick={() => ed.elimina()}><Trash2 size={17} /></button></div>;
}

/** Dice a chi usa un lettore di schermo che cosa è scelto. */
function Voce(): ReactElement { const l = usePagina().elementi.filter((e) => e.visibile), scelti = useStato((s) => s.scelti), i = l.findIndex((e) => e.id === scelti[0]); return <p className="nascosto" aria-live="polite">{scelti.length > 1 ? `${scelti.length} elementi scelti` : i >= 0 ? `${l[i]!.nome}, elemento ${i + 1} di ${l.length}` : ''}</p>; }

/** Sul telefono la barra cambia con ciò che si sta facendo. Sta sotto la scena, mai sopra: la foto si vede sempre tutta. */
function BarraBassa(): ReactElement {
  const ed = useEditore(), p = usePagina(), strumento = useStato((s) => s.strumento), scelti = useStato((s) => s.scelti), anima = useStato((s) => s.anima);
  if (DI_MASCHERA.has(strumento)) return <BarraMaschera />;
  if (strumento === 'disegna') return <BarraMatita />;
  if (scelti.length) return <BarraRapida />;
  return <div className="barra-rapida"><button type="button" onClick={() => ed.imposta({ foglio: 'livelli' })}><Layers size={18} /><span>Livelli</span></button><button type="button" onClick={() => ed.tavolo?.adatta()}><Maximize size={18} /><span>Adatta</span></button>{siMuove(p) && <button type="button" aria-pressed={anima} onClick={() => ed.imposta({ anima: !anima })}>{anima ? <Pause size={18} /> : <Play size={18} />}<span>{anima ? 'Ferma' : 'Anima'}</span></button>}</div>;
}
/** Mette in moto o ferma il foglio. Compare solo se c'è qualcosa di animato. */
function Movimento(): ReactElement { const ed = useEditore(), anima = useStato((s) => s.anima), nome = anima ? 'Ferma le animazioni' : 'Vedi le animazioni'; return <button type="button" className="pi mini" aria-label={nome} title={nome} aria-pressed={anima} onClick={() => ed.imposta({ anima: !anima })}>{anima ? <Pause size={16} /> : <Play size={16} />}</button>; }
/** Sul telefono: le azioni più comuni su ciò che è scelto, a portata di pollice. */
function BarraRapida(): ReactElement {
  const ed = useEditore(); useStato((s) => s.progetto); const e = ed.scelto, foto = e?.tipo === 'foto' ? e : null;
  const b = (nome: string, i: ReactElement, fai: () => void, spento = false): ReactElement => <button key={nome} type="button" disabled={spento} onClick={fai}>{i}<span>{nome}</span></button>;
  return <div className="barra-rapida" role="toolbar" aria-label="Azioni rapide">{b(e?.tipo === 'soggetto' ? 'Azioni' : 'Modifica', <SlidersHorizontal size={18} />, () => ed.imposta({ foglio: 'proprieta' }))}{e?.tipo === 'soggetto' && b('Selezione', NOMI_STRUMENTI.get('pennello')!.icona, () => ed.usa('pennello'))}{foto?.risorsa && b('Ritaglia', <Crop size={18} />, () => ed.usa('ritaglia'))}{foto?.risorsa && b('Gira', <RotateCw size={18} />, () => giraFoto(ed, foto))}{!foto?.principale && b('Duplica', <Copy size={18} />, () => ed.duplica())}{b('Livelli', <Layers size={18} />, () => ed.imposta({ foglio: 'livelli' }))}{b('Elimina', <Trash2 size={18} />, () => ed.elimina())}{b('Fatto', <Check size={18} />, () => ed.scegli([]))}</div>;
}
function BarraMaschera(): ReactElement {
  const ed = useEditore(), s = useStato((x) => x.strumento), g = useStato((x) => x.maschera.guida); useStato((x) => x.scelti); const so = ed.soggettoAttivo;
  return <div className="barra-strumento"><p className="minuto">{s === 'guidata' && g === 'si' ? 'Passa sopra le parti che mancano.' : s === 'guidata' && g === 'no' ? 'Passa sopra le parti di troppo.' : NOMI_STRUMENTI.get(s)?.aiuto}</p><SoggettiDaScegliere /><div className="riga scorre-x">{[...NOMI_STRUMENTI.values()].map((x) => <button key={x.v} type="button" className="pi" aria-pressed={s === x.v} aria-label={x.nome} title={x.nome} onClick={() => ed.usa(x.v)}>{x.icona}</button>)}</div><OpzioniStrumento /><div className="riga"><button type="button" className="p piccolo" onClick={() => ed.apri('soggetti', true)}>Rifinisci</button>{so?.maschera && <button type="button" className="p piccolo primo" onClick={() => { ed.usa('seleziona'); ed.scegli([so.id]); ed.imposta({ foglio: 'proprieta' }); }}>Nome e azioni</button>}<button type="button" className="p piccolo spinge" onClick={() => ed.usa('seleziona')}><Check size={16} />Fatto</button></div></div>;
}
const BarraMatita = (): ReactElement => { const ed = useEditore(); return <div className="barra-strumento"><OpzioniMatita /><div className="riga"><button type="button" className="p piccolo spinge" onClick={() => ed.usa('seleziona')}><Check size={16} />Fatto</button></div></div>; };

const RAPPORTI: readonly [string, number][] = [['Libero', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['4:5', 4 / 5], ['3:4', 3 / 4], ['2:3', 2 / 3], ['9:16', 9 / 16]];
function BarraRitaglio(): ReactElement | null {
  const ed = useEditore(), t = ed.tavolo, [, rifai] = useState(0);
  useEffect(() => t?.ritaglio.iscrivi(() => rifai((n) => n + 1)), [t]);
  if (!t) return null; const r = t.ritaglio, m = r.misure;
  return <div className="sopra-palco barra-ritaglio"><div className="riga scorre-x">{RAPPORTI.map(([n, v]) => <button key={n} type="button" className="gettone" aria-pressed={Math.abs(r.rapporto - v) < 0.001} onClick={() => r.blocca(v)}>{n}</button>)}</div><div className="riga"><button type="button" className="pi" aria-label="Gira di 90°" title="Gira di 90°" onClick={() => r.gira()}><RotateCw size={19} /></button><button type="button" className="pi" aria-label="Specchia" title="Specchia" onClick={() => r.specchia()}><FlipHorizontal2 size={19} /></button><button type="button" className="pi" aria-label="Foto intera" title="Foto intera" onClick={() => r.azzera()}><RotateCcw size={19} /></button><span className="minuto">{m.w} × {m.h}</span><button type="button" className="p piccolo spinge" onClick={() => r.annulla()}>Annulla</button><button type="button" className="p piccolo primo" onClick={() => r.applica()}>Ritaglia</button></div></div>;
}

// ── Finestre del progetto ───────────────────────────────────────────────────────────────────────────────────

function Conflitto(): ReactElement {
  const ed = useEditore();
  return <div className="banda" role="alert"><span>Questo progetto è stato modificato in un’altra scheda. Il salvataggio è in pausa.</span><button type="button" className="p piccolo" onClick={() => { ed.chiuso = true; location.reload(); }}>Prendi l’altra versione</button><button type="button" className="p piccolo primo" style={{ marginLeft: 0 }} onClick={() => void ed.salvaCopia().then((id) => { ed.chiuso = true; impostaGuardia(null); vai(`/progetto/${id}`); avvisa('Il tuo lavoro è salvo in una copia.'); }).catch((e: unknown) => segnalaErrore(e))}>Tieni la mia in una copia</button></div>;
}

async function salvaModello(ed: Editore): Promise<void> {
  const p = ed.stato.progetto, nome = await chiediTesto('Salva come modello', p.titolo, { testo: 'Impaginazione, testi, stili e regolazioni. Le foto non vengono incluse: al loro posto resterà uno spazio da riempire.' }); if (!nome) return;
  const pagine = rinnova(p.pagine).map((q) => ({ ...q, elementi: q.elementi.filter((e) => e.tipo !== 'soggetto').map((e): Elemento => { const n = senzaFoto(e); return n.tipo === 'dialogo' ? { ...n, battute: n.battute.map((b) => ({ ...b, ritratto: null })) } : e.soggetto && (n.tipo === 'etichetta' || n.tipo === 'prompt') ? { ...n, automatico: true } : n; }) })), ora = Date.now();
  try { await metti('libreria', { id: nuovoId(), tipo: 'modello', nome, creato: ora, modificato: ora, miniatura: null, dati: { pagine, tipoProgetto: p.tipo, tema: p.tema } }); avvisa('Modello salvato nella Libreria'); } catch (e) { segnalaErrore(e); }
}
/** Un progetto nuovo che mette a confronto la foto di partenza e la scena com'è adesso, con la stessa inquadratura: si esportano insieme, e questa scena resta com'è. */
async function primaDopo(ed: Editore): Promise<void> {
  const p = ed.pagina, pr = ed.stato.progetto; if (!p.elementi.some((e) => e.tipo === 'foto' && e.risorsa)) { avvisa('Qui non c’è ancora una foto da confrontare.'); return; }
  const k = Math.min(scalaOriginale(p), 3200 / Math.max(p.w, p.h)), w = Math.round(p.w * k), h = Math.round(p.h * k);
  const ferma = async (q: Pagina, nome: string): Promise<{ id: Id; w: number; h: number }> => { const { tela, mancano } = await rendiPagina(q, { w, h, adatta: 'contieni', colore: '#0e1428' }); if (mancano.length) { tela.width = 0; throw new Error('Una foto di questa scena non è più su questo dispositivo.'); } try { return { id: (await salvaTela(tela, 'istantanea', nome, 'image/jpeg')).id, w, h }; } finally { tela.width = 0; } };
  ed.imposta({ occupato: 'Preparo il prima e dopo…' });
  try {
    const foto = [await ferma(soloOriginale(p), 'La foto'), await ferma(p, 'La scena')], m = modello('confronto-divisa')!;
    await crea(m.tipo, m.crea(ed.tema, foto).map((q) => ({ ...q, nome: 'Prima e dopo', elementi: q.elementi.map((e) => (e.tipo === 'confronto' ? { ...e, etichettaPrima: 'La foto', etichettaDopo: 'La scena' } : e)) })), { titolo: `${eNomeDato(pr.titolo, 'Senza titolo') ? 'Prima' : `${pr.titolo}: prima`} e dopo`, tema: pr.tema, lingua: pr.lingua, data: pr.data, luogo: pr.luogo, luogoId: pr.luogoId });
  } catch (e) { segnalaErrore(e, 'Non riesco a preparare il confronto.'); } finally { ed.imposta({ occupato: null }); }
}
/** Prima si salva, così «Annulla» lo rimette com'era; poi l'editor si chiude senza riscriverlo. */
async function eliminaQuesto(ed: Editore): Promise<void> { try { await elimina([ed.stato.progetto], () => lasciaEditore(ed.stato.progetto.id, '/editor')); } catch (e) { segnalaErrore(e); } }
async function copiaProgetto(ed: Editore): Promise<void> { try { const id = await ed.salvaCopia(); avvisa('Copia salvata', { azione: { nome: 'Aprila', fai: () => vai(`/progetto/${id}`) } }); } catch (e) { segnalaErrore(e); } }

function Versioni({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), [l, set] = useState<{ id: string; quando: number; progetto: Progetto }[] | null>(null);
  useEffect(() => { void versioniDi(ed.stato.progetto.id).then((v) => set(v.map((x) => ({ ...x, progetto: migra(x.progetto) })))).catch(() => set([])); }, [ed]);
  return <Finestra titolo="Versioni precedenti" chiudi={chiudi}><div className="colonna"><p className="tenue">Mentre lavori, ogni qualche minuto l’app mette da parte una copia. Ne restano dieci.</p>{!l ? <Attesa /> : !l.length ? <p>Ancora nessuna: arriverà con le prossime modifiche.</p> : <ul className="lista-semplice">{l.map((v) => <li key={v.id}><span><strong>{fa(v.quando)}</strong><span className="minuto"> {new Date(v.quando).toLocaleString(linguaApp(), { dateStyle: 'medium', timeStyle: 'short' })}, {tn(v.progetto.pagine.length, '{1} pagina', '{1} pagine')}</span></span><button type="button" className="p piccolo" onClick={() => { ed.modificaProgetto('Torna a una versione precedente', () => ({ ...v.progetto, id: ed.stato.progetto.id }), Math.min(ed.stato.indice, v.progetto.pagine.length - 1)); chiudi(); avvisa('Versione ripristinata. Se cambi idea, usa Annulla.'); }}>{t('Riprendi¦versione')}</button></li>)}</ul>}</div></Finestra>;
}

/** Titolo, data, luogo e collegamenti: servono alla linea del tempo e alla Collezione. */
function DatiProgetto({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), p = useStato((s) => s.progetto), giochi = useTabella('giochi') ?? [], luoghi = useTabella('luoghi') ?? [], su = (x: Partial<Progetto>, g: string): void => ed.modificaProgetto('Dati del progetto', (q) => ({ ...q, ...x }), undefined, `dati-${g}`);
  return <Finestra titolo="Dati del progetto" chiudi={chiudi} piede={<button type="button" className="p primo" onClick={chiudi}>Fatto</button>}><div className="colonna">
    <Campo nome="Titolo"><Testo value={p.titolo} maxLength={120} onChange={(e) => su({ titolo: e.target.value }, 'titolo')} /></Campo>
    <div className="due"><Campo nome="Data del ricordo"><input type="date" className="testo" value={p.data} onChange={(e) => su({ data: e.target.value }, 'data')} /></Campo><Campo nome="Luogo"><Testo value={p.luogo} list="luoghi-noti" placeholder="Scrivilo tu: niente GPS" onChange={(e) => su({ luogo: e.target.value, luogoId: luoghi.find((l) => l.nome === e.target.value)?.id ?? null }, 'luogo')} /></Campo></div><datalist id="luoghi-noti">{luoghi.map((l) => <option key={l.id} value={l.nome} />)}</datalist>
    <Campo nome="Descrizione"><Area value={p.descrizione} onChange={(e) => su({ descrizione: e.target.value }, 'descrizione')} /></Campo><CampoEtichette nome="Etichette" valori={p.tag} cambia={(tag) => su({ tag }, 'tag')} />
    {giochi.length > 0 && <Campo nome="Gioco collegato"><Tendina valore={p.giocoId ?? ''} voci={[{ v: '', nome: 'Nessuno' }, ...giochi.map((g) => ({ v: g.id, nome: g.titolo }))]} cambia={(v) => su({ giocoId: v || null }, 'gioco')} /></Campo>}
    <p className="minuto">Con una data, il progetto compare nella linea del tempo del Diario.</p>
    <Collegati genere="progetto" id={p.id} esci={(fai) => { chiudi(); void ed.salva().then(fai); }} /></div></Finestra>;
}

