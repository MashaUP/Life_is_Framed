// Pannello delle proprietà: mostra solo ciò che ha senso per l'elemento scelto.
import { useMemo, useState, type ReactElement } from 'react';
import { ArrowDown, ArrowUp, Crop, Eraser, FlipHorizontal2, ImagePlus, Plus, RotateCw, SlidersHorizontal, Trash2, UserPlus, UserRound } from 'lucide-react';
import { comeParla, conNome, nuovoPersonaggio, salvaPersonaggio } from '../../dati/personaggi.ts';
import { azione, AZIONI, NOMI_LINGUE, SUGGERITE, testoAzione } from '../../modelli/azioni.ts';
import { conEsiti } from '../../modelli/comparse.ts';
import { cambiaTipo, conCornice } from '../../modelli/cornici.ts';
import { disegno } from '../../modelli/disegni.ts';
import { conFreccia, traduci, trova } from '../../modelli/operazioni.ts';
import { conFoto, giraRitaglio, modificaRitaglio, specchiaFoto } from '../../modelli/pagine.ts';
import { nuovoId } from '../../nucleo/id.ts';
import type { Azione, Battuta, ElAdesivo, ElCapitolo, ElConfronto, ElDialogo, ElDisegno, ElEtichetta, ElFoto, ElFreccia, ElFumetto, ElGlifo, ElHud, ElMirino, ElNota, ElOverlay, ElPrompt, ElScelta, ElTesto, Elemento, Glifo, Id, Lingua, Opzione } from '../../nucleo/tipi.ts';
import { frecciaTasti, NOMI_EFFETTI, puntata } from '../../nucleo/valori.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { pulisci } from '../tuoiPng.ts';
import { vai } from '../percorso.ts';
import { usePersonaggi } from '../personaggi.ts';
import { COLORI_ESITO, conFamiglia, famigliaDi, type FamigliaTasti } from '../../disegno/elementi.ts';
import { Disegno } from '../disegno.tsx';
import { Area, Campo, Colori, Cursore, Foto, Levetta, Menu, ScegliFoto, Scelte, Tendina, Testo } from '../comuni.tsx';
import { RigaScorre } from '../RigaScorre.tsx';
import { cambiaPreferenze, usePreferenze, useTelefono } from '../usa.ts';
import { CtxFrase } from './Caratteri.tsx';
import { Allinea, CtxSezioni, FrecciaEditor, GlifoEditor, Posizione, ScegliDisegno, ScegliGlifo, Sezione, Solo, StileTestoEditor, type Parte } from './controlli.tsx';
import { useEditore, usePagina, useScelti, useStato, type Editore } from './stato.ts';
import { PannelloSoggetto } from './Interazioni.tsx';
import { MioStile } from './MioStile.tsx';
import { AzioniStile } from './Stile.tsx';
import { t, tn } from '../../nucleo/lingue.ts';

type Su<T> = (x: Partial<T>, gruppo?: string, nome?: string) => void;

const PARTI: readonly { v: Parte; nome: string }[] = [{ v: 'contenuto', nome: 'Contenuto' }, { v: 'stile', nome: 'Stile' }, { v: 'posizione', nome: 'Posizione' }];
/** Quelle che sul telefono si dividono in tre schede: le altre stanno già tutte in uno schermo. */
const LUNGHE: ReadonlySet<Elemento['tipo']> = new Set<Elemento['tipo']>(['soggetto', 'foto', 'prompt', 'etichetta', 'testo', 'dialogo', 'scelta', 'nota', 'fumetto', 'hud', 'capitolo']);
const fraseDi = (e: Elemento): string => (e.tipo === 'dialogo' ? e.battute[0]?.testo ?? '' : e.tipo === 'scelta' ? e.opzioni[0]?.testo ?? '' : e.tipo === 'capitolo' ? e.titolo : 'testo' in e && typeof e.testo === 'string' ? e.testo : '');

export function Proprieta(): ReactElement {
  const ed = useEditore(), scelti = useScelti(), p = usePagina(), telefono = useTelefono(), { essenziale } = usePreferenze(), parte = useStato((s) => s.parte), e = scelti[0], divisa = telefono && !essenziale && scelti.length === 1 && !!e && LUNGHE.has(e.tipo), vale = useMemo(() => ({ parte: divisa ? parte : null, essenziale }), [divisa, parte, essenziale]);
  if (!e) return <NienteScelto />;
  if (scelti.length > 1) return <div className="proprieta"><p className="tenue">{scelti.length} elementi scelti</p><AzioniStile /><Posizione /></div>;
  const su: Su<Elemento> = (x, g, nome) => ed.cambia(nome ?? `Modifica «${e.nome}»`, (q) => ({ ...q, ...x }) as Elemento, g ?? null);
  return (
    <CtxSezioni.Provider value={vale}><CtxFrase.Provider value={fraseDi(e)}><div className="proprieta" key={e.id}>
      {divisa && <div className="schede-proprieta"><Scelte etichetta="Parti delle proprietà" valore={parte} voci={PARTI} cambia={(v) => { ed.imposta({ parte: v }); document.querySelector('.foglio-basso .scorre')?.scrollTo({ top: 0 }); }} /></div>}
      <Solo di="contenuto">{e.tipo !== 'soggetto' && !essenziale && <Campo nome="Nome del livello"><Testo value={e.nome} maxLength={80} onChange={(x) => su({ nome: x.target.value }, 'nome', 'Rinomina')} /></Campo>}</Solo>
      <Specifiche e={e} su={su} ed={ed} />
      <Solo di="posizione">{e.tipo !== 'soggetto' && !(e.tipo === 'foto' && e.principale) && p.elementi.some((x) => x.tipo === 'soggetto') && ['etichetta', 'prompt', 'freccia', 'testo', 'adesivo'].includes(e.tipo) && <Campo nome="Appartiene a"><select className="testo" value={e.soggetto ?? ''} onChange={(x) => su({ soggetto: x.target.value || null }, undefined, 'Collega al soggetto')}><option value="">Nessun soggetto</option>{p.elementi.filter((x) => x.tipo === 'soggetto').map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>}</Solo>
      <Solo di="stile"><AzioniStile />{!essenziale && <MioStile e={e} />}</Solo>
      <Posizione />
      {essenziale && <button type="button" className="p vuoto" onClick={() => cambiaPreferenze({ essenziale: false })}>Mostra tutto</button>}
    </div></CtxFrase.Provider></CtxSezioni.Provider>
  );
}

function NienteScelto(): ReactElement {
  const ed = useEditore(), n = usePagina().elementi.length;
  return <div className="proprieta vuota"><p className="mano">Tocca qualcosa nella scena</p><p className="tenue">{n > 1 ? 'Qui compaiono le proprietà di ciò che scegli: testo, colori, contorno, posizione.' : 'Comincia scegliendo un soggetto nella foto.'}</p>{n <= 1 && <button type="button" className="p primo" onClick={() => { ed.apri('soggetti', true); ed.usa('guidata'); }}>Scegli un soggetto</button>}</div>;
}

function Specifiche({ e, su, ed }: { e: Elemento; su: Su<Elemento>; ed: Editore }): ReactElement | null {
  const per = <T extends Elemento>(): Su<T> => su as unknown as Su<T>;
  switch (e.tipo) {
    case 'soggetto': return <PannelloSoggetto id={e.id} />;
    case 'foto': return <PFoto e={e} su={per<ElFoto>()} ed={ed} />;
    case 'prompt': return <PPrompt e={e} su={per<ElPrompt>()} ed={ed} />;
    case 'etichetta': return <PEtichetta e={e} su={per<ElEtichetta>()} ed={ed} />;
    case 'testo': return <PTesto e={e} su={per<ElTesto>()} ed={ed} />;
    case 'dialogo': return <PDialogo e={e} su={per<ElDialogo>()} ed={ed} />;
    case 'scelta': return <PScelta e={e} su={per<ElScelta>()} ed={ed} />;
    case 'glifo': return <PGlifo e={e} su={per<ElGlifo>()} ed={ed} />;
    case 'adesivo': return <PAdesivo e={e} ed={ed} su={per<ElAdesivo>()} />;
    case 'disegno': return <PDisegno e={e} su={per<ElDisegno>()} ed={ed} />;
    case 'freccia': return <Sezione titolo="Freccia"><FrecciaEditor libera s={(e).stile} cambia={(x, g) => ed.cambia<ElFreccia>('Freccia', (q) => ({ ...q, stile: { ...q.stile, ...x } }), g)} /></Sezione>;
    case 'nota': return <PNota e={e} su={per<ElNota>()} ed={ed} />;
    case 'fumetto': return <PFumetto e={e} su={per<ElFumetto>()} ed={ed} />;
    case 'overlay': return <POverlay e={e} su={per<ElOverlay>()} />;
    case 'hud': return <PHud e={e} su={per<ElHud>()} ed={ed} />;
    case 'capitolo': return <PCapitolo e={e} su={per<ElCapitolo>()} ed={ed} />;
    case 'mirino': return <PMirino e={e} su={per<ElMirino>()} />;
    case 'confronto': return <PConfronto e={e} su={per<ElConfronto>()} ed={ed} />;
  }
}
interface P<T> { e: T; su: Su<T>; ed: Editore }
// ── Foto ────────────────────────────────────────────────────────────────────────────────────────────────────

export function giraFoto(ed: Editore, e: ElFoto): void { ed.modifica('Gira la foto', (p) => modificaRitaglio(p, e, { giri: ((e.giri + 1) % 4) as ElFoto['giri'], ritaglio: giraRitaglio(e.ritaglio) })); }
export function specchia(ed: Editore, e: ElFoto): void { ed.modifica('Specchia la foto', (p) => modificaRitaglio(p, e, specchiaFoto(e))); }

function PFoto({ e, su, ed }: P<ElFoto>): ReactElement {
  const co = e.cornice, metti = (c: ElFoto['cornice'], g?: string): void => ed.modifica('Cornice', (p) => ed.risistema(conCornice(p, e.id, c)), g ? `${g}:${e.id}` : null), cornice = (x: Partial<ElFoto['cornice']>, g?: string): void => metti({ ...co, ...x }, g);
  return (
    <>
      <Solo di="contenuto"><div className="attrezzini"><button type="button" className="p piccolo" disabled={!e.risorsa} onClick={() => ed.usa('ritaglia')}><Crop size={16} />Ritaglia</button><button type="button" className="pi mini" title="Gira di 90°" aria-label="Gira di 90°" disabled={!e.risorsa} onClick={() => giraFoto(ed, e)}><RotateCw size={18} /></button><button type="button" className="pi mini" title="Specchia" aria-label="Specchia" disabled={!e.risorsa} onClick={() => specchia(ed, e)}><FlipHorizontal2 size={18} /></button>
        <ScegliFoto className="pi mini" etichetta={e.risorsa ? 'Sostituisci la foto' : 'Scegli la foto'} dopo={(v) => { const f = v[0]!; ed.modifica(e.risorsa ? 'Sostituisci la foto' : 'Aggiungi la foto', (p) => ({ ...p, elementi: p.elementi.map((x) => (x.id === e.id ? conFoto(e, f) : x.tipo === 'soggetto' && x.foto === e.id ? { ...x, maschera: null, riquadro: null } : x)) })); }}><ImagePlus size={18} /></ScegliFoto></div>
      <button type="button" className="p" disabled={!e.risorsa} onClick={() => ed.apri('atmosfera', true)}><SlidersHorizontal size={17} />Luce, colore e atmosfera</button></Solo>
      <Sezione titolo="Cornice" parte="stile" chiusa={e.principale}>
        <Tendina etichetta="Tipo di cornice" valore={co.tipo} voci={{ nessuna: 'Nessuna', polaroid: 'Istantanea', cartolina: 'Cartolina', strappata: 'Bordo strappato', nastro: 'Fissata con nastro', angoli: 'Angolini da album', pellicola: 'Pellicola', pennello: 'Fondo a pennellate', 'bordo-mano': 'Cornice disegnata', sottile: 'Filo sottile', fumetto: 'Vignetta' }} cambia={(tipo) => metti(cambiaTipo(co, tipo))} />
        {co.tipo !== 'nessuna' && <><Colori nome="Colore" valore={co.colore} cambia={(colore) => cornice({ colore }, 'cornice')} /><Cursore nome="Spessore" valore={co.spessore} min={2} max={90} base={26} cambia={(spessore) => cornice({ spessore }, 'cornice')} /><Cursore nome="Ombra" valore={co.ombra} min={0} max={100} cambia={(ombra) => cornice({ ombra }, 'cornice')} /></>}
        {(co.tipo === 'polaroid' || co.tipo === 'cartolina') && <><Cursore nome="Carta vissuta" valore={co.usura ?? 0} min={0} max={100} base={0} cambia={(usura) => cornice({ usura }, 'usura')} /><Cursore nome="Altre foto sotto" valore={co.pila ?? 0} min={0} max={3} base={0} cambia={(pila) => cornice({ pila }, 'pila')} /></>}
        <Cursore nome="Pezzi di nastro" valore={co.nastri} min={0} max={4} cambia={(nastri) => cornice({ nastri }, 'nastri')} />
        {(co.nastri > 0 || co.tipo === 'nastro') && <Colori nome="Colore del nastro" valore={co.coloreNastro} cambia={(coloreNastro) => cornice({ coloreNastro }, 'nastro')} />}
        <Campo nome="Didascalia"><Testo value={co.didascalia} placeholder="Scritta sotto la foto" onChange={(x) => cornice({ didascalia: x.target.value }, 'didascalia')} /></Campo>
        {co.didascalia && co.stileDidascalia && <StileTestoEditor nome="Carattere della didascalia" chiuso s={co.stileDidascalia} cambia={(f, g) => ed.cambia<ElFoto>('Didascalia', (q) => ({ ...q, cornice: { ...q.cornice, stileDidascalia: f(q.cornice.stileDidascalia!) } }), g)} />}
      </Sezione>
      {!e.principale && <Sezione titolo="Riquadro da tavola" parte="stile" chiusa><Campo nome="Numero"><Testo value={e.numero} maxLength={4} placeholder="Nessuno" onChange={(x) => su({ numero: x.target.value }, 'numero')} /></Campo>{co.tipo === 'fumetto' && <Cursore nome="Inclinazione" valore={e.inclina} min={-30} max={30} base={0} unita="°" cambia={(inclina) => su({ inclina }, 'inclina')} />}</Sezione>}
      <Solo di="posizione">{e.principale && <Levetta nome="Bloccata come sfondo" spiega="Sbloccala per spostarla o ridimensionarla" attiva={e.bloccato} cambia={(bloccato) => su({ bloccato })} />}</Solo>
    </>
  );
}

// ── Azioni ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Elenco delle azioni con tasto e testo. Lo usano le proprietà e il pannello delle interazioni. */
export function ElencoAzioni({ azioni, lingua, cambia, tipo }: { azioni: readonly Azione[]; lingua: Lingua; cambia: (a: Azione[], gruppo?: string) => void; tipo: keyof typeof SUGGERITE }): ReactElement {
  const una = (id: Id, x: Partial<Azione>, g?: string): void => cambia(azioni.map((a) => (a.id === id ? { ...a, ...x } : a)), g);
  const LIBERI = ['Y', 'X', 'B', 'A', 'L', 'R', 'LT', 'RT'], prossimo = (): Glifo => ({ genere: 'lettera', valore: LIBERI.find((v) => !azioni.some((a) => a.glifo.valore === v)) ?? 'A' });
  const mostra = [...SUGGERITE[tipo], ...AZIONI.filter((a) => a.categorie.includes(tipo)).map((a) => a.chiave)].filter((k, i, l) => l.indexOf(k) === i && !azioni.some((a) => a.verbo === k));
  return (
    <div className="colonna">
      <ul className="azioni-lista">{azioni.map((a, i) => (
        <li key={a.id}><RigaScorre sinistra={[{ nome: 'Elimina', icona: <Trash2 size={19} />, pericolo: true, fai: () => cambia(azioni.filter((x) => x.id !== a.id)) }]}><div className="riga-azione"><ScegliGlifo valore={a.glifo} etichetta={`Tasto di «${a.testo}»`} cambia={(glifo) => una(a.id, { glifo })} /><Testo value={a.testo} aria-label={`Testo dell’azione ${i + 1}`} onChange={(x) => una(a.id, { testo: x.target.value, verbo: null }, `azione-${a.id}`)} />
          <button type="button" className="pi mini" aria-label="Sposta su" disabled={!i} onClick={() => { const v = [...azioni]; [v[i - 1], v[i]] = [v[i]!, v[i - 1]!]; cambia(v); }}><ArrowUp size={16} /></button><button type="button" className="pi mini" aria-label={`Togli «${a.testo}»`} onClick={() => cambia(azioni.filter((x) => x.id !== a.id))}><Trash2 size={16} /></button></div></RigaScorre></li>
      ))}</ul>
      {azioni.length < 8 && <div className="gettoni">{mostra.slice(0, 8).map((k) => <button key={k} type="button" className="gettone" onClick={() => cambia([...azioni, { id: nuovoId(), glifo: prossimo(), testo: testoAzione(k, lingua), verbo: k, icona: azione(k)?.icona ?? null }])}><Plus size={13} />{testoAzione(k, lingua)}</button>)}
        <select className="gettone" aria-label="Altre azioni" value="" onChange={(x) => { const k = x.target.value; if (k) cambia([...azioni, { id: nuovoId(), glifo: prossimo(), testo: k === '-' ? 'Nuova azione' : testoAzione(k, lingua), verbo: k === '-' ? null : k, icona: null }]); }}><option value="">Altre…</option><option value="-">Scritta da te</option>{AZIONI.map((a) => <option key={a.chiave} value={a.chiave}>{a.testi[lingua]}</option>)}</select></div>}
    </div>
  );
}

/** Quale controller, e che cosa si vede dei tasti che qui non fanno niente. */
export function TastiAzioni({ e, su }: { e: ElPrompt; su: (x: Partial<ElPrompt>, g?: string, nome?: string) => void }): ReactElement | null {
  const f = famigliaDi(e.azioni); if (e.disposizione === 'arco' || e.azioni.length > 4) return null;
  return <><Campo nome="Tasti"><Scelte etichetta="Tasti" valore={f ?? ('altri' as FamigliaTasti)} voci={[{ v: 'lettere', nome: 'A B X Y', titolo: 'Lettere' }, { v: 'forme', nome: '△ □ ○ ✕', titolo: 'Forme' }, { v: 'frecce', nome: '↑ ← → ↓', titolo: 'Frecce' }]} cambia={(v) => su({ azioni: conFamiglia(e.azioni, v) }, undefined, 'Tasti')} /></Campo>
    {e.disposizione === 'croce' && f && e.azioni.length < 4 && <Campo nome="Gli altri tasti"><Scelte etichetta="Gli altri tasti" valore={e.altriTasti ?? 'nessuno'} voci={[{ v: 'nessuno', nome: 'Nascosti' }, { v: 'spenti', nome: 'Spenti' }, { v: 'chiari', nome: 'Chiari' }]} cambia={(altriTasti) => su({ altriTasti }, undefined, 'Gli altri tasti')} /></Campo>}</>;
}
function PPrompt({ e, su, ed }: P<ElPrompt>): ReactElement {
  return (
    <>
      <Sezione titolo="Azioni"><ElencoAzioni azioni={e.azioni} lingua={e.lingua} tipo="oggetto" cambia={(azioni, g) => su({ azioni }, g, 'Azioni')} />
        <div className="due"><Campo nome="Disposizione"><Tendina valore={e.disposizione} voci={{ croce: 'A croce', lista: 'In elenco', riga: 'In riga', arco: 'Intorno al mouse' }} cambia={(disposizione) => su({ disposizione })} /></Campo><Campo nome="Lingua"><Tendina valore={e.lingua} voci={NOMI_LINGUE} cambia={(l) => ed.cambia<ElPrompt>('Lingua delle azioni', (q) => traduci(q, l))} /></Campo></div>
        <TastiAzioni e={e} su={su} />
        <Cursore nome="Distanza" valore={e.distanza * 100} min={50} max={220} base={100} unita="%" cambia={(v) => su({ distanza: v / 100 }, 'distanza')} />
        {e.azioni.length > 1 && <Campo nome="Azione evidenziata"><select className="testo" value={e.attiva} onChange={(x) => su({ attiva: Number(x.target.value) })}><option value={-1}>Nessuna</option>{e.azioni.map((a, i) => <option key={a.id} value={i}>{a.testo}</option>)}</select></Campo>}
        <div className="due"><Campo nome="Fondo"><Tendina valore={e.fondo} voci={{ nessuno: 'Nessuno', striscia: 'Striscia', pennello: 'Pennellata', riquadro: 'Riquadro', nastro: 'Nastro', carta: 'Carta' }} cambia={(fondo) => su({ fondo })} /></Campo></div>
        {e.fondo !== 'nessuno' && <Colori nome="Colore del fondo" valore={e.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo }, 'fondo')} />}
      </Sezione>
      <Sezione titolo="Freccia" parte="stile"><Levetta nome="Mostra la freccia" attiva={puntata(e)} cambia={(v) => { const s = v && e.soggetto ? trova(ed.pagina, e.soggetto) : undefined; if (s?.tipo === 'soggetto') { ed.modifica('Freccia', (p) => conFreccia(p, s.id, 'tasti', ed.opzioniInterazione(s))); return; } ed.cambia<ElPrompt>('Freccia', (q) => { const { punta: _, ...senza } = q; return v ? { ...q, freccia: q.freccia ?? frecciaTasti(ed.tema), punta: { x: 0, y: 220 } } : senza; }); }} />{puntata(e) && <FrecciaEditor s={e.freccia} cambia={(x, g) => ed.cambia<ElPrompt>('Freccia', (q) => ({ ...q, freccia: { ...(q.freccia ?? frecciaTasti(ed.tema)), ...x } }), g)} />}</Sezione>
      <GlifoEditor s={e.glifo} cambia={(x, g) => ed.cambia<ElPrompt>('Aspetto dei tasti', (q) => ({ ...q, glifo: { ...q.glifo, ...x } }), g)} />
      <StileTestoEditor chiuso s={e.testo} cambia={(f, g) => ed.cambia<ElPrompt>('Carattere', (q) => ({ ...q, testo: f(q.testo) }), g)} />
    </>
  );
}

function PEtichetta({ e, su, ed }: P<ElEtichetta>): ReactElement {
  return (
    <>
      <Sezione titolo={t('Etichetta¦nome')}>
        <Campo nome="Testo"><Area value={e.testo} data-principale onChange={(x) => su({ testo: x.target.value }, 'testo')} /></Campo>
        <Campo nome="Descrizione"><Area value={e.descrizione} placeholder="Facoltativa" onChange={(x) => su({ descrizione: x.target.value }, 'descrizione')} /></Campo>
        <Campo nome="Stato"><Testo value={e.stato} list="stati" placeholder="Nuovo, visto, importante…" onChange={(x) => su({ stato: x.target.value }, 'stato')} /></Campo><datalist id="stati">{['Nuovo', 'Visto', 'Importante', 'Preferito'].map((v) => <option key={v} value={v} />)}</datalist>
        {(e.descrizione || e.stato || e.testo.includes('\n')) && <Allinea valore={e.allinea} cambia={(allinea) => su({ allinea })} />}
        <Levetta nome="Sottolineata" attiva={e.sottolinea} cambia={(sottolinea) => su({ sottolinea })} />
        <Campo nome="Fondo"><Tendina valore={e.fondo} voci={{ nessuno: 'Nessuno', nastro: 'Nastro', carta: 'Carta', riquadro: 'Riquadro', pennello: 'Pennellata' }} cambia={(fondo) => su({ fondo })} /></Campo>
        {e.fondo !== 'nessuno' && <Colori nome="Colore del fondo" valore={e.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo }, 'fondo')} />}
      </Sezione>
      <Sezione titolo="Freccia" parte="stile"><Levetta nome="Mostra la freccia" attiva={e.frecciaVisibile} cambia={(frecciaVisibile) => su({ frecciaVisibile })} />{e.frecciaVisibile && <FrecciaEditor s={e.freccia} cambia={(x, g) => ed.cambia<ElEtichetta>('Freccia', (q) => ({ ...q, freccia: { ...q.freccia, ...x } }), g)} />}</Sezione>
      <Sezione titolo="Prospettiva" parte="posizione" chiusa><Cursore nome="Inclina in orizzontale" valore={e.prospettiva.x} min={-45} max={45} base={0} unita="°" cambia={(x) => su({ prospettiva: { ...e.prospettiva, x } }, 'prospettiva')} /><Cursore nome="Inclina in verticale" valore={e.prospettiva.y} min={-45} max={45} base={0} unita="°" cambia={(y) => su({ prospettiva: { ...e.prospettiva, y } }, 'prospettiva')} /></Sezione>
      <StileTestoEditor nome="Carattere del nome" s={e.stile} chiuso cambia={(f, g) => ed.cambia<ElEtichetta>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
      {(e.descrizione || e.stato) && <StileTestoEditor nome="Carattere della descrizione" chiuso s={e.stileDescrizione} cambia={(f, g) => ed.cambia<ElEtichetta>('Carattere', (q) => ({ ...q, stileDescrizione: f(q.stileDescrizione) }), g)} />}
    </>
  );
}

function PTesto({ e, su, ed }: P<ElTesto>): ReactElement {
  return (
    <>
      <Sezione titolo="Testo">
        <Campo nome="Scritta"><Area value={e.testo} data-principale onChange={(x) => su({ testo: x.target.value }, 'testo')} /></Campo><p className="minuto">Scrivi [A] o [X] per inserire un tasto nel testo.</p>
        {(e.w > 0 || e.testo.includes('\n')) && <Allinea valore={e.allinea} cambia={(allinea) => su({ allinea })} />}
        <Cursore nome="Larghezza (0 = libera)" valore={e.w} min={0} max={1900} passo={10} base={0} cambia={(w) => su({ w: w < 40 ? 0 : w }, 'w')} />
        <Campo nome="Fondo"><Tendina valore={e.fondo} voci={{ nessuno: 'Nessuno', riquadro: 'Riquadro', pennello: 'Pennellata' }} cambia={(fondo) => su({ fondo })} /></Campo>
        {e.fondo !== 'nessuno' && <><Colori nome="Colore del fondo" valore={e.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo }, 'fondo')} /><Cursore nome="Opacità del fondo" valore={e.opacitaFondo * 100} min={0} max={100} unita="%" cambia={(v) => su({ opacitaFondo: v / 100 }, 'fondo')} /></>}
      </Sezione>
      <StileTestoEditor nome="Carattere" s={e.stile} cambia={(f, g) => ed.cambia<ElTesto>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
    </>
  );
}

// ── Dialoghi e scelte ───────────────────────────────────────────────────────────────────────────────────────

function PDialogo({ e, su, ed }: P<ElDialogo>): ReactElement {
  const messaggi = e.aspetto === 'messaggi', ritratti = e.mostraRitratto && e.aspetto === 'riquadro', nomi = e.battute.some((b) => b.chi.trim()); // ogni aspetto mostra solo i comandi che lo cambiano
  const una = (id: Id, x: Partial<Battuta>, g?: string): void => su({ battute: e.battute.map((b) => (b.id === id ? { ...b, ...x } : b)) }, g, 'Battuta'), cast = usePersonaggi() ?? [], chi = [...new Set([...e.battute.map((b) => b.chi), ...cast.map((p) => p.nome)].filter(Boolean))];
  return (
    <>
      <Sezione titolo="Battute">
        {e.battute.map((b, i) => (
          <RigaScorre key={b.id} className="di-battuta" sinistra={e.battute.length > 1 ? [{ nome: 'Elimina', icona: <Trash2 size={19} />, pericolo: true, fai: () => su({ battute: e.battute.filter((x) => x.id !== b.id), attiva: Math.min(e.attiva, e.battute.length - 2) }) }] : []}><div className={`battuta${e.attiva === i ? ' attiva' : ''}`}>
            <div className="riga"><Testo value={b.chi} list="chi-parla" placeholder="Chi parla" aria-label={`Chi dice la battuta ${i + 1}`} onChange={(x) => { const p = conNome(cast, x.target.value); una(b.id, p ? comeParla(p) : { chi: x.target.value }, `chi-${b.id}`); }} />
              <Menu className="pi mini" etichetta={`Scegli chi dice la battuta ${i + 1}`} voci={[...cast.map((p) => ({ nome: p.nome, icona: <UserRound size={16} />, fai: () => una(b.id, comeParla(p)) })), ...(cast.length ? [null] : []), { nome: b.chi.trim() && !conNome(cast, b.chi) ? `Aggiungi «${b.chi.trim()}» ai personaggi` : 'I tuoi personaggi', icona: <UserPlus size={16} />, fai: () => { if (b.chi.trim() && !conNome(cast, b.chi)) void salvaPersonaggio(nuovoPersonaggio({ nome: b.chi.trim(), colore: b.colore, ritratto: b.ritratto })).then(() => avvisa(`«${b.chi.trim()}» è tra i personaggi`), (z: unknown) => segnalaErrore(z)); else vai('/studio/personaggi'); } }]}><UserRound size={16} /></Menu>
              <input type="color" className="colore-piccolo" aria-label="Colore del nome" title="Colore del nome" value={b.colore || e.stileNome.colore} onChange={(x) => una(b.id, { colore: x.target.value }, `col-${b.id}`)} />
              <button type="button" className="pi mini" aria-label="Sposta su" disabled={!i} onClick={() => { const v = [...e.battute]; [v[i - 1], v[i]] = [v[i]!, v[i - 1]!]; su({ battute: v }); }}><ArrowUp size={16} /></button>
              <button type="button" className="pi mini" aria-label="Elimina la battuta" disabled={e.battute.length < 2} onClick={() => su({ battute: e.battute.filter((x) => x.id !== b.id), attiva: Math.min(e.attiva, e.battute.length - 2) })}><Trash2 size={16} /></button></div>
            <Area value={b.testo} aria-label={`Battuta ${i + 1}`} {...(i ? {} : { 'data-principale': true })} onChange={(x) => una(b.id, { testo: x.target.value }, `bat-${b.id}`)} onFocus={() => { if (e.attiva >= 0 && e.attiva !== i) su({ attiva: i }, 'attiva'); }} />
            {(ritratti || messaggi) && <div className="riga">{ritratti && <><Foto id={b.ritratto} alt="Ritratto" className="ritratto" /><ScegliFoto className="p piccolo" tipo="adesivo" dopo={(v) => una(b.id, { ritratto: v[0]!.id })}>{b.ritratto ? 'Cambia' : 'Ritratto'}</ScegliFoto></>}<Scelte etichetta="Lato" valore={b.lato} cambia={(lato) => una(b.id, { lato })} voci={[{ v: 'sinistra', nome: 'Sinistra' }, { v: 'destra', nome: 'Destra' }]} /></div>}
          </div></RigaScorre>
        ))}
        <datalist id="chi-parla">{chi.map((c) => <option key={c} value={c} />)}</datalist>
        <button type="button" className="p" onClick={() => { const u = e.battute[e.battute.length - 1], altro = chi.find((c) => c !== u?.chi); su({ battute: [...e.battute, { id: nuovoId(), chi: altro ?? '', testo: '', colore: e.battute.find((b) => b.chi === altro)?.colore ?? '', ritratto: e.battute.find((b) => b.chi === altro)?.ritratto ?? null, lato: u?.lato === 'sinistra' ? 'destra' : 'sinistra' }], ...(e.attiva >= 0 ? { attiva: e.battute.length } : {}) }, undefined, 'Aggiungi una battuta'); }}><Plus size={16} />Aggiungi una battuta</button>
        {e.battute.length > 1 && <Campo nome="Nella scena si vede"><select className="testo" value={e.attiva} onChange={(x) => su({ attiva: Number(x.target.value) })}><option value={-1}>Tutta la conversazione</option>{e.battute.map((b, i) => <option key={b.id} value={i}>Battuta {i + 1}{b.chi ? ` · ${b.chi}` : ''}</option>)}</select></Campo>}
        {e.battute.length > 1 && e.attiva >= 0 && <p className="minuto">In anteprima e nei video le battute scorrono una dopo l’altra.</p>}
      </Sezione>
      <Sezione titolo="Aspetto" parte="stile">
        <Tendina etichetta="Stile del dialogo" valore={e.aspetto} voci={{ sottotitolo: 'Sottotitolo', riquadro: 'Riquadro', cinema: 'Cinematografico', messaggi: 'Messaggi' }} cambia={(aspetto) => su({ aspetto, ...(aspetto !== 'sottotitolo' && e.opacitaFondo < 0.1 ? { opacitaFondo: 0.7 } : {}), ...(aspetto === 'messaggi' ? { attiva: -1, w: Math.min(e.w, 560) } : {}) })} />
        {!messaggi && <Allinea valore={e.allinea} cambia={(allinea) => su({ allinea })} />}
        <Cursore nome="Larghezza" valore={e.w} min={200} max={2000} passo={10} cambia={(w) => su({ w }, 'w')} />
        {!messaggi && <><Cursore nome="Opacità del fondo" valore={e.opacitaFondo * 100} min={0} max={100} unita="%" cambia={(v) => su({ opacitaFondo: v / 100 }, 'opfondo')} />{e.opacitaFondo > 0 && <Colori nome="Colore del fondo" valore={e.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo }, 'fondo')} />}</>}
        {nomi && <Levetta nome="Nome di chi parla" attiva={e.mostraNome} cambia={(mostraNome) => su({ mostraNome })} />}{e.aspetto === 'riquadro' && <Levetta nome="Ritratto" attiva={e.mostraRitratto} cambia={(mostraRitratto) => su({ mostraRitratto })} />}<Levetta nome="Virgolette" attiva={e.virgolette} cambia={(virgolette) => su({ virgolette })} />
      </Sezione>
      <StileTestoEditor nome="Carattere delle battute" chiuso senza={messaggi ? 'ombra' : undefined} s={e.stile} cambia={(f, g) => ed.cambia<ElDialogo>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
      {nomi && e.mostraNome && <StileTestoEditor nome="Carattere dei nomi" chiuso s={e.stileNome} cambia={(f, g) => ed.cambia<ElDialogo>('Carattere', (q) => ({ ...q, stileNome: f(q.stileNome) }), g)} />}
    </>
  );
}

function PScelta({ e, su, ed }: P<ElScelta>): ReactElement {
  const pagine = useStato((s) => s.progetto.pagine), qui = useStato((s) => s.indice), altre = pagine.map((p, i) => ({ p, i })).filter((x) => x.i !== qui), fatte = conEsiti(e);
  const una = (id: Id, x: Partial<Opzione>, g?: string): void => su({ opzioni: e.opzioni.map((o) => (o.id === id ? { ...o, ...x } : o)) }, g, 'Opzione');
  return (
    <>
      <Sezione titolo="Scelta">
        <Campo nome="Domanda"><Area value={e.domanda} data-principale placeholder="Facoltativa" onChange={(x) => su({ domanda: x.target.value }, 'domanda')} /></Campo>
        {e.opzioni.map((o, i) => (
          <RigaScorre key={o.id} className="di-battuta" sinistra={e.opzioni.length < (fatte ? 2 : 3) ? [] : [{ nome: 'Elimina', icona: <Trash2 size={19} />, pericolo: true, fai: () => su({ opzioni: e.opzioni.filter((x) => x.id !== o.id), scelta: e.scelta === i ? -1 : e.scelta > i ? e.scelta - 1 : e.scelta }) }]}><div className={`battuta${e.scelta === i ? ' attiva' : ''}`}>
            <div className="riga">{o.glifo && <ScegliGlifo valore={o.glifo} cambia={(glifo) => una(o.id, { glifo })} etichetta={`Tasto dell’opzione ${i + 1}`} />}<Testo value={o.testo} aria-label={`Opzione ${i + 1}`} onChange={(x) => una(o.id, { testo: x.target.value }, `op-${o.id}`)} /><button type="button" className="pi mini" aria-label="Elimina l’opzione" disabled={e.opzioni.length < (fatte ? 2 : 3)} onClick={() => su({ opzioni: e.opzioni.filter((x) => x.id !== o.id), scelta: e.scelta === i ? -1 : e.scelta > i ? e.scelta - 1 : e.scelta })}><Trash2 size={16} /></button></div>
            <Testo value={o.nota} placeholder="Nota sotto l’opzione (facoltativa)" aria-label={`Nota dell’opzione ${i + 1}`} onChange={(x) => una(o.id, { nota: x.target.value }, `no-${o.id}`)} />
            <div className="com-e-andata" role="group" aria-label={`Com’è andata con l’opzione ${i + 1}`}><span className="minuto">Com’è andata</span>{([['si', 'spunta', 'Con la spunta'], ['no', 'croce', 'Con la x']] as const).map(([v, d, nome]) => <button key={v} type="button" className="pi mini" aria-pressed={o.esito === v} aria-label={nome} title={nome} style={{ color: (v === 'si' ? e.coloreSi : e.coloreNo) || COLORI_ESITO[v] }} onClick={() => una(o.id, { esito: o.esito === v ? undefined : v })}><Disegno chiave={d} lato={20} spessore={8} /></button>)}{o.esito && <button type="button" className="p piccolo vuoto" onClick={() => una(o.id, { esito: undefined })}>Togli</button>}</div>
            <ScegliDisegno valore={o.icona} nessuno cambia={(icona) => una(o.id, { icona })} />
            {altre.length > 0 && <Campo nome="Porta a"><Tendina valore={o.vai ?? ''} voci={[{ v: '', nome: 'La prossima scena' }, ...altre.map(({ p, i: j }) => ({ v: p.id, nome: `${j + 1}. ${p.nome}` }))]} cambia={(v) => una(o.id, { vai: v || null })} /></Campo>}
          </div></RigaScorre>
        ))}
        {altre.length > 0 && e.opzioni.some((o) => o.vai) && <p className="minuto">Guardando la storia a tutto schermo ci si ferma qui e si sceglie. Nel video si segue l’opzione evidenziata.</p>}
        {e.opzioni.length < (fatte ? 8 : 6) && <button type="button" className="p" onClick={() => su({ opzioni: [...e.opzioni, { id: nuovoId(), testo: 'Nuova opzione', nota: '', glifo: fatte && !e.opzioni.some((o) => o.glifo) ? null : { genere: 'lettera', valore: ['X', 'B', 'Y', 'A', 'L', 'R'].find((v) => !e.opzioni.some((o) => o.glifo?.valore === v)) ?? 'A' }, icona: null, ...(fatte ? { esito: 'si' as const } : {}) }], ...(e.opzioni.length >= 2 && e.disposizione === 'affiancate' ? { disposizione: 'lista' } : {}) }, undefined, 'Aggiungi un’opzione')}><Plus size={16} />Aggiungi un’opzione</button>}
        <Campo nome="Opzione evidenziata"><select className="testo" value={e.scelta} onChange={(x) => su({ scelta: Number(x.target.value) })}><option value={-1}>Nessuna</option>{e.opzioni.map((o, i) => <option key={o.id} value={i}>{o.testo || `Opzione ${i + 1}`}</option>)}</select></Campo>
      </Sezione>
      <Sezione titolo="Aspetto" parte="stile">
        <Campo nome="Disposizione"><Tendina valore={e.disposizione} voci={[{ v: 'affiancate', nome: 'Affiancate' }, { v: 'lista', nome: 'In elenco' }, ...(e.opzioni.length > 2 || e.disposizione === 'croce' ? [{ v: 'croce' as const, nome: 'A croce' }] : [])]} cambia={(disposizione) => su({ disposizione })} /></Campo>
        <div className="due"><Cursore nome="Larghezza" valore={e.w} min={200} max={2000} passo={10} cambia={(w) => su({ w }, 'w')} /><Cursore nome="Distanza" valore={e.distanza * 100} min={40} max={260} base={100} unita="%" cambia={(v) => su({ distanza: v / 100 }, 'dist')} /></div>
        <Campo nome="Fondo"><Tendina valore={e.fondo} voci={{ nessuno: 'Nessuno', striscia: 'Striscia', riquadro: 'Riquadro', pennello: 'Pennellata' }} cambia={(fondo) => su({ fondo })} /></Campo>
        {e.fondo !== 'nessuno' && <><Colori nome="Colore del fondo" valore={e.coloreFondo} cambia={(coloreFondo) => su({ coloreFondo }, 'fondo')} /><Cursore nome="Opacità del fondo" valore={e.opacitaFondo * 100} min={0} max={100} unita="%" cambia={(v) => su({ opacitaFondo: v / 100 }, 'opf')} /></>}
        <Colori nome="Colore dell’opzione evidenziata" valore={e.coloreScelta} cambia={(coloreScelta) => su({ coloreScelta }, 'cscelta')} />
        {e.opzioni.some((o) => o.esito === 'si') && <Colori nome="Colore della spunta" valore={e.coloreSi || COLORI_ESITO.si} cambia={(coloreSi) => su({ coloreSi }, 'csi')} />}{e.opzioni.some((o) => o.esito === 'no') && <Colori nome="Colore della x" valore={e.coloreNo || COLORI_ESITO.no} cambia={(coloreNo) => su({ coloreNo }, 'cno')} />}
        <Levetta nome="Tasti accanto alle opzioni" attiva={e.opzioni.some((o) => o.glifo)} cambia={(v) => su({ opzioni: e.opzioni.map((o, i) => ({ ...o, glifo: v ? o.glifo ?? { genere: 'lettera', valore: ['X', 'B', 'Y', 'A', 'L', 'R'][i % 6]! } : null })) })} />
      </Sezione>
      <GlifoEditor s={e.glifo} cambia={(x, g) => ed.cambia<ElScelta>('Aspetto dei tasti', (q) => ({ ...q, glifo: { ...q.glifo, ...x } }), g)} />
      <StileTestoEditor nome="Carattere delle opzioni" chiuso s={e.stile} cambia={(f, g) => ed.cambia<ElScelta>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
      <StileTestoEditor nome="Carattere della domanda" chiuso s={e.stileDomanda} cambia={(f, g) => ed.cambia<ElScelta>('Carattere', (q) => ({ ...q, stileDomanda: f(q.stileDomanda) }), g)} />
    </>
  );
}

// ── Il resto ────────────────────────────────────────────────────────────────────────────────────────────────

const PGlifo = ({ e, su, ed }: P<ElGlifo>): ReactElement => <><Campo nome="Tasto"><ScegliGlifo valore={e.glifo} cambia={(glifo) => su({ glifo })} /></Campo><GlifoEditor titolo="Aspetto" s={e.stile} cambia={(x, g) => ed.cambia<ElGlifo>('Aspetto del tasto', (q) => ({ ...q, stile: { ...q.stile, ...x } }), g)} /></>;

function PAdesivo({ e, su, ed }: P<ElAdesivo>): ReactElement {
  const d = disegno(e.disegno), [lavoro, setLavoro] = useState(false);
  const pulito = async (): Promise<void> => { if (!e.risorsa) return; setLavoro(true); try { const r = await pulisci(e.risorsa, e.nome); if (!r) { avvisa('Qui non c’è uno sfondo che so togliere: funziona con uno sfondo nero, bianco o di un colore solo.'); return; } const k = Math.max(e.w, e.h) / Math.max(r.w, r.h); ed.cambia<ElAdesivo>('Togli lo sfondo', (q) => ({ ...q, risorsa: r.id, w: r.w * k, h: r.h * k }), null, [e.id]); } catch (x) { segnalaErrore(x); } finally { setLavoro(false); } };
  return (
    <Sezione titolo="Adesivo">
      {!e.risorsa && <><ScegliDisegno nome="Disegno" valore={e.disegno} cambia={(k) => su({ disegno: k })} /><Colori nome="Colore del tratto" valore={e.colore} cambia={(colore) => su({ colore }, 'colore')} /><Cursore nome="Spessore del tratto" valore={e.spessore} min={1} max={18} passo={0.5} base={5} cambia={(spessore) => su({ spessore }, 'spessore')} />
        {d?.pieni?.length ? <Colori nome="Riempimento" valore={e.riempi} nessuno={() => su({ riempi: null })} cambia={(riempi) => su({ riempi }, 'riempi')} /> : null}</>}
      {e.risorsa && <><button type="button" className="p" disabled={lavoro} onClick={() => void pulito()}><Eraser size={16} />{lavoro ? 'Tolgo lo sfondo…' : 'Togli lo sfondo'}</button><Levetta nome="Tutto di un colore" spiega="Un disegno nero diventa bianco, come gli altri" attiva={!!e.tinta} cambia={(v) => su({ tinta: v ? (e.tinta ?? '#ffffff') || '#ffffff' : '' })} />{e.tinta && <Colori nome="Colore" valore={e.tinta} cambia={(tinta) => su({ tinta }, 'tinta')} />}</>}
      <Cursore nome="Bordo bianco da adesivo" valore={e.bordo} min={0} max={24} base={0} cambia={(bordo) => su({ bordo }, 'bordo')} /><Cursore nome="Ombra" valore={e.ombra} min={0} max={100} base={0} cambia={(ombra) => su({ ombra }, 'ombra')} />
    </Sezione>
  );
}

function PDisegno({ e, su, ed }: P<ElDisegno>): ReactElement {
  const t = e.tratti.filter((x) => x.strumento !== 'gomma'), u = t[t.length - 1];
  return <Sezione titolo="Disegno a mano"><p className="minuto">{tn(t.length, '{1} tratto', '{1} tratti')}</p><button type="button" className="p" onClick={() => ed.apri('disegna', true)}>Continua a disegnare</button>
    {u && <><Colori nome="Colore di tutti i tratti" valore={t.every((x) => x.colore === u.colore) ? u.colore : null} cambia={(colore) => su({ tratti: e.tratti.map((x) => (x.strumento === 'gomma' ? x : { ...x, colore })) }, 'colore')} /><Cursore nome="Spessore dell’ultimo tratto" valore={u.spessore} min={1} max={90} cambia={(v) => su({ tratti: e.tratti.map((x) => (x === u ? { ...x, spessore: v } : x)) }, 'spessore')} />
      <div className="riga"><button type="button" className="p piccolo" onClick={() => su({ tratti: e.tratti.slice(0, -1) }, undefined, 'Togli l’ultimo tratto')} disabled={e.tratti.length < 2}>Togli l’ultimo tratto</button></div></>}</Sezione>;
}

function PNota({ e, su, ed }: P<ElNota>): ReactElement {
  return (
    <>
      <Sezione titolo={t('Biglietto¦foglietto')}>
        <Campo nome="Testo"><Area value={e.testo} data-principale onChange={(x) => su({ testo: x.target.value }, 'testo')} /></Campo>
        <Campo nome="Carta"><Tendina valore={e.carta} voci={{ strappata: 'Strappata', righe: 'A righe', quadretti: 'A quadretti', foglietto: 'Foglietto adesivo', liscia: 'Cartoncino', etichetta: 'Cartellino', nastro: 'Nastro' }} cambia={(carta) => su({ carta })} /></Campo>
        <Colori nome="Colore" valore={e.colore} cambia={(colore) => su({ colore }, 'colore')} />{!e.caselle && !!e.testo.trim() && <Allinea valore={e.allinea} cambia={(allinea) => su({ allinea })} />}
        <div className="due"><Cursore nome="Larghezza" valore={e.w} min={60} max={1600} cambia={(w) => su({ w }, 'w')} /><Cursore nome="Altezza" valore={e.h} min={40} max={1600} cambia={(h) => su({ h }, 'h')} /></div>
        {e.carta !== 'nastro' && <Levetta nome="Fissato con il nastro" attiva={e.nastro} cambia={(nastro) => su({ nastro })} />}<Levetta nome="Caselle da spuntare" spiega="Le righe che iniziano con [ ] o [x]" attiva={e.caselle} cambia={(caselle) => su({ caselle, ...(caselle && !/\[/.test(e.testo) ? { testo: e.testo.split('\n').map((r) => `[ ] ${r}`).join('\n'), allinea: 'sinistra' } : {}) })} />
      </Sezione>
      {!!e.testo.trim() && <StileTestoEditor nome="Carattere" chiuso s={e.stile} cambia={(f, g) => ed.cambia<ElNota>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />}
    </>
  );
}

function PFumetto({ e, su, ed }: P<ElFumetto>): ReactElement {
  return (
    <>
      <Sezione titolo="Fumetto">
        <Campo nome="Testo"><Area value={e.testo} data-principale onChange={(x) => su({ testo: x.target.value }, 'testo')} /></Campo>
        <Campo nome="Forma"><Tendina valore={e.forma} voci={{ parlato: 'Parlato', pensiero: 'Pensiero', grido: 'Grido', didascalia: 'Didascalia' }} cambia={(forma) => su({ forma })} /></Campo>
        <div className="due"><Cursore nome="Larghezza" valore={e.w} min={60} max={1200} cambia={(w) => su({ w }, 'w')} /><Cursore nome="Altezza" valore={e.h} min={40} max={900} cambia={(h) => su({ h }, 'h')} /></div>
        <Colori nome="Colore" valore={e.colore} cambia={(colore) => su({ colore }, 'colore')} /><Cursore nome="Bordo" valore={e.bordo} min={0} max={18} passo={0.5} base={5} cambia={(bordo) => su({ bordo }, 'bordo')} /><Colori nome="Colore del bordo" valore={e.coloreBordo} cambia={(coloreBordo) => su({ coloreBordo }, 'cbordo')} />
      </Sezione>
      <StileTestoEditor nome="Carattere" chiuso s={e.stile} cambia={(f, g) => ed.cambia<ElFumetto>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
    </>
  );
}

const CON_DIREZIONE = new Set(['luce', 'riavvolgi', 'scie', 'distorsione', 'particelle', 'doppia', 'striscia', 'riflesso', 'pioggia', 'neve']), CON_DIMENSIONE = new Set(['vignetta', 'grana', 'luce', 'polvere', 'nebbia', 'particelle', 'riavvolgi', 'scie', 'distorsione', 'doppia', 'pellicola', 'striscia', 'bordo', 'riflesso', 'pioggia', 'lampi', 'neve']), CON_COLORE = new Set(['vignetta', 'luce', 'bande', 'nebbia', 'velo', 'riavvolgi', 'scie', 'particelle', 'pellicola', 'dissolvenza', 'striscia', 'bordo', 'riflesso', 'pioggia', 'lampi', 'neve']);
function POverlay({ e, su }: { e: ElOverlay; su: Su<ElOverlay> }): ReactElement {
  return <Sezione titolo={NOMI_EFFETTI[e.effetto]}><Cursore nome="Intensità" valore={e.intensita} min={0} max={100} base={50} cambia={(intensita) => su({ intensita }, 'intensita')} />{CON_DIMENSIONE.has(e.effetto) && <Cursore nome={e.effetto === 'riavvolgi' || e.effetto === 'scie' ? 'Lunghezza delle scie' : e.effetto === 'distorsione' ? 'Ampiezza delle onde' : 'Dimensione'} valore={e.dimensione} min={0} max={100} base={50} cambia={(dimensione) => su({ dimensione }, 'dimensione')} />}{CON_DIREZIONE.has(e.effetto) && <Cursore nome={e.effetto === 'particelle' || e.effetto === 'pioggia' || e.effetto === 'neve' ? 'Direzione del movimento' : 'Direzione'} valore={e.direzione} min={-180} max={180} base={0} unita="°" cambia={(direzione) => su({ direzione }, 'direzione')} />}{CON_COLORE.has(e.effetto) && <Colori nome="Colore" valore={e.colore} cambia={(colore) => su({ colore }, 'colore')} />}</Sezione>;
}

function PHud({ e, su, ed }: P<ElHud>): ReactElement {
  const c = e.componente;
  return (
    <>
      <Sezione titolo="Contenuto">
        {c !== 'spirale' && <Campo nome={c === 'inventario' ? 'Quantità' : 'Testo'}><Area value={e.testo} data-principale {...(c === 'indicatore' ? { placeholder: 'Facoltativo' } : {})} onChange={(x) => su({ testo: x.target.value }, 'testo')} /></Campo>}
        {(c === 'obiettivo' || c === 'orario' || c === 'inventario') && <Campo nome={c === 'obiettivo' ? 'Titoletto' : 'Dettaglio'}><Testo value={e.dettaglio} onChange={(x) => su({ dettaglio: x.target.value }, 'dettaglio')} /></Campo>}
        {c === 'datario' && <p className="tenue">Cifre, spazi, apostrofi, punti e trattini: come le stampavano le compatte.</p>}
        {c !== 'spirale' && c !== 'datario' && <ScegliDisegno valore={e.icona} cambia={(icona) => su({ icona: icona ?? '' })} />}
        {c === 'spirale' && <Cursore nome="Avanzamento" valore={e.valore * 100} min={0} max={100} unita="%" cambia={(v) => su({ valore: v / 100 }, 'valore')} />}
        <Colori nome="Colore" valore={e.colore} cambia={(colore) => ed.cambia<ElHud>('Colore', (q) => ({ ...q, colore, stile: { ...q.stile, colore } }), 'colore')} />
      </Sezione>
      {c !== 'spirale' && (c !== 'indicatore' || !!e.testo) && <StileTestoEditor nome="Carattere" chiuso s={e.stile} cambia={(f, g) => ed.cambia<ElHud>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />}
    </>
  );
}

function PCapitolo({ e, su, ed }: P<ElCapitolo>): ReactElement {
  const luogo = e.variante === 'luogo';
  return (
    <>
      <Sezione titolo={luogo ? 'Luogo' : 'Capitolo'}>
        <Campo nome={luogo ? 'Capitolo (facoltativo)' : 'Numero'}><Testo value={e.numero} onChange={(x) => su({ numero: x.target.value }, 'numero')} /></Campo>
        <Campo nome={luogo ? 'Nome del luogo' : 'Titolo'}><Area value={e.titolo} data-principale onChange={(x) => su({ titolo: x.target.value }, 'titolo')} /></Campo>
        <Campo nome="Sottotitolo"><Area value={e.sottotitolo} onChange={(x) => su({ sottotitolo: x.target.value }, 'sottotitolo')} /></Campo>
        <Campo nome="Data o dettaglio"><Testo value={e.dettaglio} onChange={(x) => su({ dettaglio: x.target.value }, 'dettaglio')} /></Campo>
        <Campo nome="Composizione"><Tendina valore={e.variante} voci={{ minimo: 'Essenziale', cinema: 'Da cinema', luogo: 'Arrivo in un luogo', diario: 'Pagina di diario' }} cambia={(variante) => su({ variante })} /></Campo>
        <Allinea valore={e.allinea} cambia={(allinea) => su({ allinea })} /><Levetta nome="Decorazioni" attiva={e.decoro} cambia={(decoro) => su({ decoro })} /><Cursore nome="Larghezza" valore={e.w} min={200} max={2000} passo={10} cambia={(w) => su({ w }, 'w')} />
      </Sezione>
      <StileTestoEditor nome="Carattere del titolo" chiuso senza={e.variante === 'cinema' ? 'maiuscole' : undefined} s={e.stile} cambia={(f, g) => ed.cambia<ElCapitolo>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
      <StileTestoEditor nome="Carattere del resto" chiuso s={e.stilePiccolo} cambia={(f, g) => ed.cambia<ElCapitolo>('Carattere', (q) => ({ ...q, stilePiccolo: f(q.stilePiccolo) }), g)} />
    </>
  );
}

const MOSTRA: Record<keyof ElMirino['mostra'], string> = { angoli: 'Angoli del mirino', dati: 'Dati di scatto', esposizione: 'Scala dell’esposizione', data: 'Data e ora', zoom: 'Zoom', batteria: 'Batteria' };
function PMirino({ e, su }: { e: ElMirino; su: Su<ElMirino> }): ReactElement {
  const m = e.mostra;
  const campo = (nome: string, k: 'iso' | 'tempo' | 'diaframma' | 'zoom' | 'data' | 'etichetta', esempio: string): ReactElement => <Campo nome={nome}><Testo value={e[k]} placeholder={esempio} onChange={(x) => su({ [k]: x.target.value }, k)} /></Campo>;
  return (
    <>
      <Sezione titolo="Mirino">
        {(Object.keys(MOSTRA) as (keyof ElMirino['mostra'])[]).map((k) => <Levetta key={k} nome={MOSTRA[k]} attiva={e.mostra[k]} cambia={(v) => su({ mostra: { ...e.mostra, [k]: v } })} />)}
        <Levetta nome="Registrazione in corso" attiva={e.registra} cambia={(registra) => su({ registra })} /><Levetta nome="Disegnato a mano" attiva={e.aMano} cambia={(aMano) => su({ aMano })} />
        <Campo nome="Griglia"><Tendina valore={e.griglia} voci={{ nessuna: 'Nessuna', terzi: 'Terzi', aurea: 'Sezione aurea', centro: 'Centro' }} cambia={(griglia) => su({ griglia })} /></Campo>
        <Colori nome="Colore" valore={e.colore} cambia={(colore) => su({ colore }, 'colore')} /><Cursore nome="Spessore" valore={e.spessore} min={1} max={14} passo={0.5} cambia={(spessore) => su({ spessore }, 'spessore')} />
      </Sezione>
      <Sezione titolo="Dati">{m.dati && <><div className="due">{campo('ISO', 'iso', 'ISO 400')}{campo('Tempo', 'tempo', '1/125')}</div>{campo('Diaframma', 'diaframma', 'f/2.8')}</>}{m.zoom && campo('Zoom', 'zoom', '1.0×')}{m.data && campo('Data e ora', 'data', '07.10  18:42')}{campo('Scritta', 'etichetta', 'Libera')}
        {m.esposizione && <Cursore nome="Esposizione" valore={e.esposizione} min={-3} max={3} passo={0.1} base={0} cambia={(esposizione) => su({ esposizione }, 'esposizione')} />}{m.batteria && <Cursore nome="Batteria" valore={e.batteria * 100} min={0} max={100} unita="%" cambia={(v) => su({ batteria: v / 100 }, 'batteria')} />}</Sezione>
      <Sezione titolo="Punti di fuoco"><div className="riga capo"><button type="button" className="p piccolo" disabled={e.fuoco.length >= 5} onClick={() => su({ fuoco: [...e.fuoco, { x: ((e.fuoco.length * 170) % 500) - 200, y: ((e.fuoco.length * 110) % 300) - 100 }] }, undefined, 'Aggiungi un punto di fuoco')}><Plus size={15} />Aggiungi</button><button type="button" className="p piccolo" disabled={!e.fuoco.length} onClick={() => su({ fuoco: e.fuoco.slice(0, -1) }, undefined, 'Togli un punto di fuoco')}>Togli l’ultimo</button></div>
        {e.fuoco.map((f, i) => <div key={i} className="due"><Cursore nome={`Punto ${i + 1}, orizzontale`} valore={(f.x / e.w) * 200} min={-100} max={100} cambia={(v) => su({ fuoco: e.fuoco.map((q, j) => (j === i ? { ...q, x: (v / 200) * e.w } : q)) }, 'fuoco')} /><Cursore nome={`Punto ${i + 1}, verticale`} valore={(f.y / e.h) * 200} min={-100} max={100} cambia={(v) => su({ fuoco: e.fuoco.map((q, j) => (j === i ? { ...q, y: (v / 200) * e.h } : q)) }, 'fuoco')} /></div>)}</Sezione>
    </>
  );
}

function PConfronto({ e, su, ed }: P<ElConfronto>): ReactElement {
  const una = (nome: string, k: 'prima' | 'dopo'): ReactElement => <div className="campo"><span className="nome">{nome}</span><div className="riga"><Foto id={e[k]} alt={nome} className="mini-foto" /><ScegliFoto className="p piccolo" dopo={(v) => su({ [k]: v[0]!.id }, undefined, `Foto «${nome}»`)}>{e[k] ? 'Cambia' : 'Scegli'}</ScegliFoto></div></div>;
  return (
    <>
      <Sezione titolo="Prima e dopo"><div className="due">{una('Prima', 'prima')}{una('Dopo', 'dopo')}</div>
        <button type="button" className="p piccolo" onClick={() => su({ prima: e.dopo, dopo: e.prima }, undefined, 'Scambia')}><ArrowDown size={15} />Scambiale</button>
        <Campo nome="Disposizione"><Tendina valore={e.disposizione} voci={{ divisa: 'Divise da una linea', affiancata: 'Una accanto all’altra', sovrapposta: 'Una dentro l’altra' }} cambia={(disposizione) => su({ disposizione })} /></Campo>
        <Campo nome="Direzione"><Tendina valore={e.orientamento} voci={{ verticale: 'Verticale', orizzontale: 'Orizzontale', diagonale: 'Diagonale' }} cambia={(orientamento) => su({ orientamento })} /></Campo>
        {e.disposizione === 'divisa' && <><Levetta nome="La linea scorre da sola" spiega="Nei video passa dalla prima foto alla seconda" attiva={!!e.scorre} cambia={(v) => su({ scorre: v })} /><Cursore nome="Posizione del taglio" valore={e.taglio * 100} min={5} max={95} base={50} unita="%" cambia={(v) => su({ taglio: v / 100 }, 'taglio')} /><Campo nome="Linea"><Tendina valore={e.linea} voci={{ sottile: 'Sottile', mano: 'Disegnata a mano', strappo: 'Strappo', riavvolgi: 'Riavvolgimento' }} cambia={(linea) => su({ linea })} /></Campo></>}
        <Levetta nome="Etichette" attiva={e.mostraEtichette} cambia={(mostraEtichette) => su({ mostraEtichette })} />{e.mostraEtichette && <div className="due"><Campo nome="Prima"><Testo value={e.etichettaPrima} onChange={(x) => su({ etichettaPrima: x.target.value }, 'ep')} /></Campo><Campo nome="Dopo"><Testo value={e.etichettaDopo} onChange={(x) => su({ etichettaDopo: x.target.value }, 'ed')} /></Campo></div>}
        <Levetta nome="Segni del tempo" spiega="Una linea con le tacche e il punto rosso" attiva={e.segni} cambia={(segni) => su({ segni })} />
      </Sezione>
      <StileTestoEditor nome="Carattere delle etichette" chiuso s={e.stile} cambia={(f, g) => ed.cambia<ElConfronto>('Carattere', (q) => ({ ...q, stile: f(q.stile) }), g)} />
    </>
  );
}

/** Porta il cursore nel testo principale dell'elemento scelto (doppio clic nella scena). */
/** Porta il cursore nel testo dell'elemento scelto. Con «comunque», se non ha un testo, nel primo campo delle sue proprietà. */
export function scriviTesto(comunque = false): void { requestAnimationFrame(() => requestAnimationFrame(() => { const t = document.querySelector<HTMLTextAreaElement>('.proprieta [data-principale]') ?? (comunque ? document.querySelector<HTMLInputElement>('.proprieta input, .proprieta select, .proprieta button') : null); if (t) { t.focus(); if ('select' in t) t.select(); } })); }

