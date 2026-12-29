// I cassetti dell'editor: uno per ogni tipo di cosa che si può aggiungere o cambiare.
import { segnala } from '../assistente/eventi.ts';
import { lazy, Suspense, useState, type ReactElement } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Aperture, BookHeart, Gamepad2, Image as Foto1, ImagePlus, Lasso, LayoutPanelTop, MessageCircle, PanelTop, PencilLine, Plus, Shapes, Sparkles, Sticker, StickyNote, Trash2, Type } from 'lucide-react';
import { sullaPagina } from '../../disegno/misure.ts';
import { fotoLibera, istantanea, paginaDaFoto, riempiPosti, FORMATI, cambiaFormato, conFoto } from '../../modelli/pagine.ts';
import { cambiaModo, applicaTema } from '../../modelli/modi.ts';
import { TEMI } from '../../modelli/temi.ts';
import { conBordo, conMargine, conOrdine, conSpazio, inOrdine, misure } from '../../modelli/vignette.ts';
import { aggiungi } from '../../modelli/operazioni.ts';
import type { ElFoto, Modo, Pagina, Sfondo, Tema, TipoSfondo } from '../../nucleo/tipi.ts';
import { importaAdesivi } from '../tuoiPng.ts';
import { Area, Campo, Colori, Cursore, Foto, Levetta, ScegliFoto, Scelte, Tendina, Testo } from '../comuni.tsx';
import { cambiaPreferenze, useLibreria, usePreferenze } from '../usa.ts';
import { Anteprima, paginaTema } from './anteprime.tsx';
import { PanAtmosfera } from './Atmosfera.tsx';
import { Cerchia } from './Cerchia.tsx';
import { ComeNelGioco, DaTrascinare, PanCerca, PanComponenti, PanLibreria, PanRaccolta, PezziMiei, PezzoMio, postoLibero, usaVoce } from './Componenti.tsx';
import { Ovunque } from './Produzione.tsx';
import { RegolaZone } from './Zone.tsx';
import { FrecciaEditor, Sezione } from './controlli.tsx';
import { PanInterazioni } from './Interazioni.tsx';
import { PanSelezione } from './Selezione.tsx';
import { Aggiungi, TRANSIZIONI } from './Pagine.tsx';
import { Prospettiva } from './Prospettiva.tsx';
import { DaiRicordi } from './Ricordi.tsx';
import { aggiungiIstantanea } from './istantanea.ts';
import { NOMI_CASSETTI } from './nomi-cassetti.ts';
import { useEditore, usePagina, useStato, type Editore, type NomeCassetto } from './stato.ts';
import { eNomeDato } from '../../nucleo/lingue.ts';

export const CASSETTI: readonly { v: NomeCassetto; nome: string; icona: ReactElement; titolo: string }[] = [
  { v: 'soggetti', nome: NOMI_CASSETTI['soggetti']!, icona: <Lasso size={21} />, titolo: 'Scegli il soggetto' },
  { v: 'interazioni', nome: NOMI_CASSETTI['interazioni']!, icona: <Gamepad2 size={21} />, titolo: 'Soggetti e azioni' },
  { v: 'testo', nome: NOMI_CASSETTI['testo']!, icona: <Type size={21} />, titolo: 'Testi e titoli' },
  { v: 'dialogo', nome: NOMI_CASSETTI['dialogo']!, icona: <MessageCircle size={21} />, titolo: 'Dialoghi e scelte' },
  { v: 'adesivi', nome: NOMI_CASSETTI['adesivi']!, icona: <Sticker size={21} />, titolo: 'Adesivi' },
  { v: 'disegna', nome: NOMI_CASSETTI['disegna']!, icona: <PencilLine size={21} />, titolo: 'Disegna e indica' },
  { v: 'carta', nome: NOMI_CASSETTI['carta']!, icona: <StickyNote size={21} />, titolo: 'Carta e nastro' },
  { v: 'interfaccia', nome: NOMI_CASSETTI['interfaccia']!, icona: <PanelTop size={21} />, titolo: 'Interfaccia di gioco' },
  { v: 'foto', nome: NOMI_CASSETTI['foto']!, icona: <Foto1 size={21} />, titolo: 'Foto e cornici' },
  { v: 'atmosfera', nome: NOMI_CASSETTI['atmosfera']!, icona: <Aperture size={21} />, titolo: 'Luce, colore e atmosfera' },
  { v: 'effetti', nome: NOMI_CASSETTI['effetti']!, icona: <Sparkles size={21} />, titolo: 'Effetti sopra la scena' },
  { v: 'pagina', nome: NOMI_CASSETTI['pagina']!, icona: <LayoutPanelTop size={21} />, titolo: 'Pagina, tema e formato' },
  { v: 'libreria', nome: NOMI_CASSETTI['libreria']!, icona: <Shapes size={21} />, titolo: 'Preferiti e recenti' },
];

const TESTO = ['etichette', 'testi', 'capitoli'] as const, DIALOGO = ['dialoghi', 'scelte', 'fumetti'] as const, INTERFACCIA = ['hud', 'tasti', 'azioni'] as const, ADESIVI = ['adesivi'] as const, CARTA = ['carta'] as const, EFFETTI = ['effetti'] as const, FRECCE = ['frecce'] as const, CORNICI = ['cornici'] as const;

/** Il riconoscimento si carica solo se serve. */
const PerQuestaFoto = lazy(() => import('./PerQuestaFoto.tsx'));

export const Contenuto = ({ c }: { c: NomeCassetto }): ReactElement => <DaTrascinare><Dentro c={c} /></DaTrascinare>;
function Dentro({ c }: { c: NomeCassetto }): ReactElement {
  if (c.startsWith('raccolta-')) return <PanRaccolta id={c.slice(9)} />;
  switch (c) {
    case 'cerca': return <PanCerca />;
    case 'soggetti': return <PanSelezione />;
    case 'interazioni': return <PanInterazioni />;
    case 'testo': return <PanComponenti gruppi={TESTO} sopra={<PezziMiei di={['testo', 'etichetta', 'capitolo']} />} />;
    case 'dialogo': return <PanComponenti gruppi={DIALOGO} sopra={<PezziMiei di={['dialogo', 'scelta', 'fumetto']} />} />;
    case 'adesivi': return <PanAdesivi />;
    case 'disegna': return <PanDisegna />;
    case 'carta': return <PanComponenti gruppi={CARTA} sopra={<PezziMiei di={['nota']} />} />;
    case 'interfaccia': return <PanComponenti gruppi={INTERFACCIA} sopra={<PezziMiei di={['hud', 'glifo', 'prompt', 'mirino']} />} />;
    case 'foto': return <PanFoto />;
    case 'atmosfera': return <PanAtmosfera />;
    case 'effetti': return <PanEffetti />;
    case 'pagina': return <PanPagina />;
    default: return <PanLibreria />;
  }
}

function PanAdesivi(): ReactElement {
  const ed = useEditore(), miei = useLibreria('adesivo'), { ai } = usePreferenze();
  return <PanComponenti gruppi={ADESIVI} sopra={<>
    {ai && <Suspense fallback={<section className="gruppo-pezzi per-questa-foto" />}><PerQuestaFoto /></Suspense>}
    <ScegliFoto piu tipo="adesivo" className="p" dopo={(v) => importaAdesivi(v, (l) => {
      // Uno solo va subito sulla foto; se sono tanti si scelgono poi dall'elenco
      if (l.length === 1) usaVoce(ed, l[0]!);
      return (da, a) => ed.modifica('Tieni lo sfondo', (p) => ({ ...p, elementi: p.elementi.map((e) => { if (e.tipo !== 'adesivo' || e.risorsa !== da) return e; const k = Math.max(e.w, e.h) / Math.max(a.w, a.h); return { ...e, risorsa: a.id, w: a.w * k, h: a.h * k }; }) }));
    }).then(() => undefined)}><ImagePlus size={16} />Aggiungi i tuoi PNG</ScegliFoto>
    <p className="minuto">Lo sfondo nero, bianco o a quadretti se ne va da solo. Restano su questo dispositivo, pronti per ogni scena.</p>
    {miei.length > 0 && <section className="gruppo-pezzi"><h3>I tuoi</h3><div className="pezzi">{miei.map((v) => <PezzoMio key={v.id} v={v} />)}</div></section>}
    <Cerchia /><ComeNelGioco /><h3 className="titoletto">Tutti i disegni</h3>
  </>} />;
}

const PENNE = [{ v: 'penna', nome: 'Penna' }, { v: 'matita', nome: 'Matita' }, { v: 'pennarello', nome: 'Pennarello' }, { v: 'evidenziatore', nome: 'Evidenziatore' }, { v: 'gomma', nome: 'Gomma' }] as const;
export function OpzioniMatita(): ReactElement {
  const ed = useEditore(), m = useStato((s) => s.matita), su = (x: Partial<typeof m>): void => ed.imposta({ matita: { ...m, ...x }, strumento: 'disegna' });
  return <div className="colonna"><Scelte capo etichetta="Strumento" valore={m.strumento} cambia={(strumento) => su({ strumento, ...(strumento === 'evidenziatore' && m.spessore < 20 ? { spessore: 34 } : strumento !== 'evidenziatore' && strumento !== 'gomma' && m.spessore > 28 ? { spessore: 7 } : {}) })} voci={PENNE} />{m.strumento !== 'gomma' && <Colori nome="Colore" valore={m.colore} cambia={(colore) => su({ colore })} />}<Cursore nome="Spessore" valore={m.spessore} min={1} max={90} base={7} cambia={(spessore) => su({ spessore })} />{m.strumento !== 'gomma' && <Cursore nome="Opacità" valore={m.opacita * 100} min={5} max={100} base={100} unita="%" cambia={(v) => su({ opacita: v / 100 })} />}</div>;
}
function PanDisegna(): ReactElement {
  const ed = useEditore(), s = useStato((x) => x.strumento), e = ed.scelto; useStato((x) => x.scelti);
  return <PanComponenti gruppi={FRECCE} sopra={<>
    {s === 'disegna' ? <p className="tenue aiuto">Disegna sulla scena. {e?.tipo === 'disegno' ? <>I tratti si aggiungono a «{e.nome}». <button type="button" className="link" onClick={() => ed.scegli([])}>Inizia un disegno nuovo</button></> : 'Con la penna del tablet conta anche la pressione.'}</p> : <button type="button" className="p" onClick={() => ed.usa('disegna')}><PencilLine size={17} />Disegna a mano libera</button>}
    <OpzioniMatita /><Cerchia /><h3 className="titoletto">Frecce pronte</h3>{e?.tipo === 'freccia' && <Sezione titolo={`Modifica «${e.nome}»`}><FrecciaEditor s={e.stile} cambia={(x, g) => ed.cambia<typeof e>('Freccia', (q) => ({ ...q, stile: { ...q.stile, ...x } }), g)} /></Sezione>}
  </>} />;
}

/** Aggiunge foto alla pagina: prima riempie i posti vuoti, poi le appoggia libere, ognuna dove c'è più spazio. Nei fogli di diario arrivano come istantanee. */
export function aggiungiFoto(ed: Editore, v: { id: string; w: number; h: number; nome: string; scatto: string }[]): void {
  const metti = (q: Pagina): Pagina => {
    if (!q.elementi.length && v.length === 1 && q.modo !== 'diario') { const n = paginaDaFoto(v[0]!); return { ...q, w: n.w, h: n.h, elementi: n.elementi }; }
    const { pagina, restano } = riempiPosti(q, v); const quante = pagina.elementi.filter((e) => e.tipo === 'foto').length + restano.length;
    return restano.reduce((r, f, i) => { const n = q.modo === 'diario' ? istantanea(q, f, i, quante) : fotoLibera(q, f, i), m = sullaPagina(n, r); return aggiungi(r, [{ ...n, ...postoLibero(ed, r, m.w, m.h) }]); }, pagina);
  };
  // La data dello scatto entra nello stesso passo: un solo «Annulla» toglie tutto
  ed.modificaProgetto(v.length > 1 ? `Aggiungi ${v.length} foto` : 'Aggiungi una foto', (pr) => ({ ...pr, data: pr.data || (v[0]?.scatto.slice(0, 10) ?? ''), pagine: pr.pagine.map((q, i) => (i === ed.stato.indice ? metti(q) : q)) }));
  segnala(v.length > 1 ? 'foto-molte' : 'foto', { foto: v, progettoId: ed.stato.progetto.id });
}

function PanFoto(): ReactElement {
  const ed = useEditore(), p = usePagina(), l = p.elementi.filter((e): e is ElFoto => e.tipo === 'foto'), scelti = useStato((s) => s.scelti), [ricordi, setRicordi] = useState(false);
  return <PanComponenti gruppi={CORNICI} sopra={<>
    <ScegliFoto piu scatta className="p primo" dopo={(v) => aggiungiFoto(ed, v)}><Plus size={17} />Aggiungi foto</ScegliFoto>
    <button type="button" className="p" onClick={() => setRicordi(true)}><BookHeart size={17} />Dai tuoi ricordi…</button>{ricordi && <DaiRicordi chiudi={() => setRicordi(false)} />}
    {ed.fotoAttiva?.risorsa && <button type="button" className="p" title="Il primo piano del soggetto, su un’istantanea appoggiata in un angolo" onClick={() => void aggiungiIstantanea(ed, ed.fotoAttiva)}><StickyNote size={17} />Istantanea accanto</button>}
    {l.length > 0 && <div className="foto-pagina">{l.map((f) => <button key={f.id} type="button" aria-pressed={scelti.includes(f.id)} aria-label={f.nome} title={f.nome} onClick={() => ed.scegli([f.id])}>{f.risorsa ? <Foto id={f.risorsa} alt="" /> : <span className="senza-foto"><Plus size={18} /></span>}</button>)}</div>}
    <Strumentini /><header className="titolo-e-comando"><h3 className="titoletto">Cornici</h3>{ed.fotoAttiva && ed.fotoAttiva.cornice.tipo !== 'nessuna' && <Ovunque che="cornice" />}</header></>} />;
}
function Strumentini(): ReactElement | null {
  const ed = useEditore(), [storta, setStorta] = useState<ElFoto | null>(null); useStato((s) => s.scelti); const f = ed.fotoAttiva; if (!f) return null;
  return <div className="riga capo"><button type="button" className="p piccolo" onClick={() => { ed.scegli([f.id]); ed.usa('ritaglia'); }}>Ritaglia</button><button type="button" className="p piccolo" title="Mette dritto un quadro, un cartello, una pagina" onClick={() => setStorta(f)}>Raddrizza</button>{storta && <Prospettiva foto={storta} chiudi={() => setStorta(null)} />}<ScegliFoto className="p piccolo" dopo={(v) => ed.cambia<ElFoto>('Sostituisci la foto', (q) => conFoto(q, v[0]!), null, [f.id])}>Sostituisci</ScegliFoto><button type="button" className="p piccolo" onClick={() => ed.apri('atmosfera', true)}>Luce e colore</button></div>;
}

function PanEffetti(): ReactElement {
  const ed = useEditore(), l = usePagina().elementi.filter((e) => e.tipo === 'overlay').reverse(), anima = useStato((s) => s.anima);
  return <PanComponenti gruppi={EFFETTI} sopra={<>
    {l.length > 0 && <section className="effetti-messi" aria-label="Effetti sulla scena"><header><h3>Sulla scena</h3>{l.length > 1 && <button type="button" className="p piccolo vuoto" onClick={() => ed.elimina(l.map((e) => e.id))}>Togli tutti</button>}<Ovunque che="effetti" /></header>{l.map((e) => (e.tipo === 'overlay' ? <div key={e.id} className="messo"><Cursore nome={e.nome} valore={e.intensita} min={0} max={100} cambia={(intensita) => ed.cambia<typeof e>(`Intensità di «${e.nome}»`, (q) => ({ ...q, intensita }), 'intensita', [e.id])} /><button type="button" className="pi mini via" aria-label={`Togli «${e.nome}»`} title={`Togli «${e.nome}»`} onClick={() => ed.elimina([e.id])}><Trash2 size={17} /></button></div> : null))}</section>}
    <Levetta nome="Vedi le animazioni mentre lavori" spiega="Scie, pulviscolo, contorni e adesivi animati" attiva={anima} cambia={(v) => ed.imposta({ anima: v })} /></>} />;
}

// ── Pagina, modalità, tema ──────────────────────────────────────────────────────────────────────────────────

export const MODI: readonly { v: Modo; nome: string; titolo: string }[] = [{ v: 'gioco', nome: 'In gioco', titolo: 'La foto a tutto campo, contorni bianchi e tasti' }, { v: 'diario', nome: 'Diario', titolo: 'La foto diventa un’istantanea su una pagina di quaderno' }, { v: 'ibrido', nome: 'Ibrido', titolo: 'Schermata di gioco con appunti a mano' }];
export function cambiaModalita(ed: Editore, modo: Modo): void { const pr = ed.stato.progetto; ed.modifica(`Modalità ${MODI.find((m) => m.v === modo)!.nome.toLowerCase()}`, (p) => ed.risistema(cambiaModo(p, modo, ed.tema, { didascalia: pr.luogo || (eNomeDato(pr.titolo, 'Senza titolo') ? '' : pr.titolo) }), true)); }

const SFONDI: Record<TipoSfondo, string> = { colore: 'Colore', sfumatura: 'Sfumatura', foto: 'La foto, sfocata', carta: 'Carta', quaderno: 'Quaderno a righe', sughero: 'Sughero', legno: 'Legno', muro: 'Parete', trasparente: 'Trasparente' };
const PARTENZA: Record<TipoSfondo, [string, string]> = { colore: ['#0e1428', '#0e1428'], sfumatura: ['#2a3157', '#c98a72'], foto: ['#0e1428', '#0e1428'], carta: ['#ddd2bd', '#5e78a8'], quaderno: ['#e4dac6', '#5e78a8'], sughero: ['#b98a5a', '#5e78a8'], legno: ['#7a5a40', '#5e78a8'], muro: ['#8f9fc0', '#5e78a8'], trasparente: ['#ffffff', '#ffffff'] };

/** L'ordine del racconto: si sceglie un riquadro e lo si porta prima o dopo. */
function Ordine(): ReactElement {
  const ed = useEditore(), l = inOrdine(usePagina()), scelti = useStato((s) => s.scelti), i = l.findIndex((f) => f.id === scelti[0]);
  const sposta = (a: number): void => ed.modifica(a < i ? 'Riquadro prima' : 'Riquadro dopo', (q) => ed.risistema(conOrdine(q, i, a)));
  return <div className="campo"><span className="nome">Ordine</span><div className="foto-pagina">{l.map((f, n) => <button key={f.id} type="button" aria-pressed={n === i} aria-label={`Riquadro ${n + 1}`} onClick={() => ed.scegli([f.id])}>{f.risorsa ? <Foto id={f.risorsa} alt="" /> : <span className="senza-foto">{n + 1}</span>}</button>)}</div>
    {i < 0 ? <p className="minuto">Scegli un riquadro per spostarlo nel racconto.</p> : <div className="riga"><button type="button" className="p piccolo" disabled={i === 0} onClick={() => sposta(i - 1)}><ArrowLeft size={15} />Prima</button><button type="button" className="p piccolo" disabled={i === l.length - 1} onClick={() => sposta(i + 1)}>Dopo<ArrowRight size={15} /></button></div>}</div>;
}

export function PanPagina(): ReactElement {
  const ed = useEditore(), p = usePagina(), pr = useStato((s) => s.progetto), pref = usePreferenze(), miei = useLibreria('tema'), s = p.sfondo, r = p.w / p.h, t = misure(p);
  const sf = (x: Partial<Sfondo>, g?: string): void => ed.modifica('Sfondo', (q) => ({ ...q, sfondo: { ...q.sfondo, ...x } }), g ?? null), scegli = (t: Tema): void => ed.modificaProgetto(`Tema «${t.nome}»`, (q) => ({ ...q, tema: t.id, pagine: q.pagine.map((x) => applicaTema(x, t)) }));
  return (
    <div className="colonna">
      <div className="campo"><span className="nome">Modalità</span><Scelte etichetta="Modalità" valore={p.modo} cambia={(m) => cambiaModalita(ed, m)} voci={MODI} /><p className="minuto">{MODI.find((m) => m.v === p.modo)!.titolo}.</p></div>
      {pr.tipo === 'scena' && pr.pagine.length === 1 && <div className="campo"><Aggiungi className="p">Aggiungi una scena</Aggiungi><p className="minuto">Da qui comincia una storia: più scene in fila, con i passaggi tra una e l’altra.</p></div>}
      <Sezione titolo="Tema"><div className="temi">{[...TEMI, ...miei.map((x) => x.dati)].map((t) => <button key={t.id} type="button" aria-pressed={pr.tema === t.id} onClick={() => scegli(t)}><Anteprima chiave={`tema|${t.id}|${JSON.stringify(t).length}`} pagina={() => paginaTema(t)} lato={260} alt="" /><span>{t.nome}</span></button>)}</div><p className="minuto">Il tema veste tutte le pagine: caratteri, tasti, contorni e frecce. I temi tuoi si creano dalla Libreria.</p></Sezione>
      <Sezione titolo="Formato"><Campo nome="Proporzioni"><select className="testo" value={FORMATI.find((f) => Math.abs(f.rapporto - r) < 0.01)?.rapporto ?? ''} onChange={(e) => { const v = Number(e.target.value); if (v) { ed.modifica('Formato della pagina', (q) => cambiaFormato(q, v, 'riempi')); ed.tavolo?.adatta(); } }}><option value="">Su misura della foto</option>{FORMATI.map((f) => <option key={f.nome} value={f.rapporto}>{f.nome}</option>)}</select></Campo>
        <div className="riga capo"><button type="button" className="p piccolo" onClick={() => { const f = ed.fotoAttiva; if (f?.principale) { ed.modifica('Foto intera', (q) => cambiaFormato(q, r, 'contieni')); } }}>Mostra la foto intera</button><button type="button" className="p piccolo" onClick={() => ed.modifica('Riempi la pagina', (q) => cambiaFormato(q, r, 'riempi'))}>Riempi la pagina</button></div><p className="minuto">Cambiando proporzioni la foto si ritaglia ai lati. Niente va perso: puoi sempre tornare indietro o spostare il ritaglio.</p></Sezione>
      {t && <Sezione titolo="Riquadri" chiusa={pr.tipo !== 'tavola'}><Ordine /><Cursore nome="Spazio tra i riquadri" valore={t.spazio} min={0} max={120} cambia={(v) => ed.modifica('Spazio tra i riquadri', (q) => ed.risistema(conSpazio(q, v)), 'riquadri-spazio')} /><Cursore nome="Margine del foglio" valore={t.margine} min={0} max={160} cambia={(v) => ed.modifica('Margine del foglio', (q) => ed.risistema(conMargine(q, v)), 'riquadri-margine')} /><Cursore nome="Spessore del bordo" valore={t.bordo} min={0} max={40} cambia={(spessore) => ed.modifica('Bordo dei riquadri', (q) => conBordo(q, { spessore }), 'riquadri-bordo')} /><Colori nome="Colore del bordo" valore={t.colore} cambia={(colore) => ed.modifica('Colore del bordo', (q) => conBordo(q, { colore }), 'riquadri-colore')} /><p className="minuto">Valgono per tutti i riquadri insieme. Per cambiarne uno solo, sceglilo: le maniglie ne cambiano la misura, le Proprietà la cornice.</p></Sezione>}
      <Sezione titolo="Sfondo" chiusa={p.modo !== 'diario'}><Tendina etichetta="Tipo di sfondo" valore={s.tipo} voci={SFONDI} cambia={(tipo) => sf({ tipo, colore: PARTENZA[tipo][0], colore2: PARTENZA[tipo][1] })} />{s.tipo !== 'trasparente' && <Colori nome="Colore" valore={s.colore} cambia={(colore) => sf({ colore }, 'sfondo')} />}{(s.tipo === 'sfumatura' || s.tipo === 'quaderno') && <Colori nome={s.tipo === 'quaderno' ? 'Righe' : 'Secondo colore'} valore={s.colore2} cambia={(colore2) => sf({ colore2 }, 'sfondo2')} />}</Sezione>
      <Sezione titolo="Questa pagina" chiusa={pr.pagine.length < 2}><Campo nome="Nome"><Testo value={p.nome} maxLength={80} onChange={(e) => ed.modifica('Nome della pagina', (q) => ({ ...q, nome: e.target.value }), 'nomepag')} /></Campo><Campo nome="Note"><Area value={p.note} placeholder="Non si vedono nella scena, solo nello Storyboard" onChange={(e) => ed.modifica('Note', (q) => ({ ...q, note: e.target.value }), 'notepag')} /></Campo>
        <Cursore nome="Durata in anteprima" valore={p.durata} min={1} max={20} passo={0.5} base={4} unita=" s" cambia={(durata) => ed.modifica('Durata', (q) => ({ ...q, durata }), 'durata')} /><Campo nome="Passaggio alla prossima"><Tendina valore={p.transizione} voci={TRANSIZIONI} cambia={(transizione) => ed.modifica('Transizione', (q) => ({ ...q, transizione }))} /></Campo></Sezione>
      <Sezione titolo="Aiuti sul foglio" chiusa><Levetta nome="Aggancia agli altri elementi" attiva={pref.aggancia} cambia={(aggancia) => cambiaPreferenze({ aggancia })} /><Levetta nome="Guide" attiva={pref.guide} cambia={(guide) => { cambiaPreferenze({ guide }); ed.imposta({}); }} /><Levetta nome="Righelli" spiega="Trascina dal righello per creare una guida" attiva={pref.righelli} cambia={(righelli) => { cambiaPreferenze({ righelli }); ed.tavolo?.adatta(); }} />
        <div className="riga capo"><button type="button" className="p piccolo" onClick={() => ed.modifica('Guida verticale', (q) => ({ ...q, guide: [...q.guide, { asse: 'x', pos: Math.round(q.w / 2) }] }))}>Guida verticale</button><button type="button" className="p piccolo" onClick={() => ed.modifica('Guida orizzontale', (q) => ({ ...q, guide: [...q.guide, { asse: 'y', pos: Math.round(q.h / 2) }] }))}>Guida orizzontale</button>{p.guide.length > 0 && <button type="button" className="p piccolo" onClick={() => ed.modifica('Togli le guide', (q) => ({ ...q, guide: [] }))}>Togli tutte</button>}</div><RegolaZone /></Sezione>
      <a className="p vuoto" href="#/libreria/temi">Crea un tema tuo<ArrowUpRight size={16} /></a>
    </div>
  );
}
