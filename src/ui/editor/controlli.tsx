// Blocchi di proprietà riusati da più elementi: carattere, contorno, tasti, frecce, posizione.
import { createContext, useContext, useState, type ReactElement, type ReactNode } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignStartHorizontal, AlignStartVertical, AlignVerticalSpaceAround, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, ChevronDown, Copy, Group, Lock, LockOpen, TextAlignCenter, TextAlignEnd, TextAlignStart, Trash2, Ungroup } from 'lucide-react';
import { sullaPagina } from '../../disegno/misure.ts';
import { GLIFI } from '../../modelli/azioni.ts';
import { nomeTasto } from '../../modelli/componenti.ts';
import { DISEGNI } from '../../modelli/disegni.ts';
import { allinea, distribuisci, raggruppa, riordina, separaGruppo, type Bordo } from '../../modelli/operazioni.ts';
import { nuovoSeme } from '../../nucleo/id.ts';
import { STILI_CONTORNO } from '../../modelli/contorni.ts';
import { trattiBase } from '../../nucleo/tratti.ts';
import type { Allineamento, Animazione, Contorno, Elemento, Glifo, StileFreccia, StileGlifo, StileTesto, Tratti } from '../../nucleo/tipi.ts';
import { Campo, Colori, Cursore, Levetta, Scelte, Tendina } from '../comuni.tsx';
import { chiediTesto } from '../avvisi.tsx';
import { Disegno } from '../disegno.tsx';
import { cambiaPreferenze, preferenze, usePreferenze } from '../usa.ts';
import { ScegliFont } from './Caratteri.tsx';
import { useEditore, usePagina, useScelti } from './stato.ts';

/** Le tre parti in cui si dividono le proprietà lunghe, sul telefono. */
export type Parte = 'contenuto' | 'stile' | 'posizione';
/** «parte» null mostra tutto. In modalità essenziale restano solo le sezioni che servono quasi sempre. */
export const CtxSezioni = createContext<{ parte: Parte | null; essenziale: boolean }>({ parte: null, essenziale: false });
/** Comandi fuori dalle sezioni, che però appartengono a una delle tre parti. */
export function Solo({ di, children }: { di: Parte; children: ReactNode }): ReactElement | null { const { parte } = useContext(CtxSezioni); return parte && parte !== di ? null : <>{children}</>; }

/** «chiusa» dice come parte. Se poi smette di valere (nasce una selezione, si accendono le opzioni avanzate) la sezione si apre da sola. Chi la apre o la chiude la ritrova così anche sul prossimo elemento. */
export function Sezione({ titolo, children, chiusa = false, azione, parte: mia = 'contenuto', extra = chiusa }: { titolo: string; children: ReactNode; chiusa?: boolean; azione?: ReactNode; parte?: Parte; /** Sparisce in modalità essenziale. */ extra?: boolean }): ReactElement | null {
  const { parte, essenziale } = useContext(CtxSezioni), { sezioni } = usePreferenze(), [aperta, set] = useState(sezioni[titolo] ?? !chiusa), [prima, segna] = useState(chiusa), [visto, vedi] = useState(titolo);
  if (visto !== titolo) { vedi(titolo); set(sezioni[titolo] ?? !chiusa); } if (prima !== chiusa) { segna(chiusa); if (!chiusa) set(true); }
  if ((parte && parte !== mia) || (essenziale && extra)) return null;
  const alterna = (): void => { set(!aperta); const { [titolo]: _via, ...altre } = preferenze().sezioni; cambiaPreferenze({ sezioni: Object.fromEntries([...Object.entries(altre).slice(-79), [titolo, !aperta]]) }); };
  return <section className="blocco"><header><button type="button" aria-expanded={aperta} onClick={alterna}><ChevronDown size={16} className="freccetta" />{titolo}</button>{azione}</header>{aperta && <div className="colonna">{children}</div>}</section>;
}

/** «senza» toglie i comandi che in quel pezzo non avrebbero effetto. */
export function StileTestoEditor({ s, cambia, nome = 'Testo', chiuso, senza }: { s: StileTesto; cambia: (f: (s: StileTesto) => StileTesto, gruppo: string) => void; nome?: string; chiuso?: boolean; senza?: 'maiuscole' | 'ombra' | undefined }): ReactElement {
  const su = (x: Partial<StileTesto>, g = 'testo'): void => cambia((v) => ({ ...v, ...x }), `${nome}-${g}`);
  return (
    <Sezione titolo={nome} parte="stile" extra={false} {...(chiuso ? { chiusa: true } : {})}>
      <ScegliFont valore={s.font} cambia={(font) => su({ font }, 'font')} />
      <Cursore nome="Grandezza" valore={s.corpo} min={12} max={260} base={42} cambia={(corpo) => su({ corpo }, 'corpo')} />
      <Colori nome="Colore" valore={s.colore} cambia={(colore) => su({ colore }, 'colore')} />
      <div className="due"><Cursore nome="Spazio tra lettere" valore={s.spaziatura * 100} min={-10} max={60} base={0} cambia={(v) => su({ spaziatura: v / 100 }, 'spaziatura')} /><Cursore nome="Interlinea" valore={s.interlinea} min={0.8} max={2.2} passo={0.05} base={1.2} cambia={(interlinea) => su({ interlinea }, 'interlinea')} /></div>
      <Cursore nome="Rinforzo del tratto" valore={s.rinforzo} min={0} max={6} passo={0.1} base={0} cambia={(rinforzo) => su({ rinforzo }, 'rinforzo')} />
      <div className="riga capo larga">{senza !== 'maiuscole' && <Levetta nome="Maiuscole" attiva={s.maiuscole} cambia={(maiuscole) => su({ maiuscole })} />}<Levetta nome="Corsivo" attiva={s.corsivo} cambia={(corsivo) => su({ corsivo })} /></div>
      {senza !== 'ombra' && <Levetta nome="Ombra" attiva={s.ombra.attiva} cambia={(attiva) => su({ ombra: { ...s.ombra, attiva } })} />}
      {senza !== 'ombra' && s.ombra.attiva && <div className="due"><Cursore nome="Sfocatura" valore={s.ombra.sfoca} min={0} max={50} cambia={(sfoca) => su({ ombra: { ...s.ombra, sfoca } }, 'ombra')} /><Cursore nome="Distanza" valore={s.ombra.dy} min={-20} max={30} cambia={(dy) => su({ ombra: { ...s.ombra, dy, dx: Math.round(dy * 0.4) } }, 'ombra')} /></div>}
      <Cursore nome="Bordo" valore={s.bordo.spessore} min={0} max={24} passo={0.5} base={0} cambia={(spessore) => su({ bordo: { ...s.bordo, spessore } }, 'bordo')} />
      {s.bordo.spessore > 0 && <Colori nome="Colore del bordo" valore={s.bordo.colore} cambia={(colore) => su({ bordo: { ...s.bordo, colore } }, 'bordo')} />}
    </Sezione>
  );
}

export const Allinea = ({ valore, cambia }: { valore: Allineamento; cambia: (v: Allineamento) => void }): ReactElement => <Scelte etichetta="Allineamento del testo" valore={valore} cambia={cambia} voci={[{ v: 'sinistra', nome: <TextAlignStart size={17} />, titolo: 'A sinistra' }, { v: 'centro', nome: <TextAlignCenter size={17} />, titolo: 'Al centro' }, { v: 'destra', nome: <TextAlignEnd size={17} />, titolo: 'A destra' }]} />;

// ── Contorno ────────────────────────────────────────────────────────────────────────────────────────────────

/** Le linee a mano che riempiono la sagoma. */
function TrattiEditor({ k, cambia }: { k: Contorno; cambia: (x: Partial<Contorno>, gruppo: string) => void }): ReactElement {
  const t = k.tratti ?? null, su = (x: Partial<Tratti>, g: string): void => cambia({ tratti: { ...(t ?? trattiBase()), ...x } }, g);
  return <><Campo nome="Linee dentro la sagoma"><Tendina valore={t?.tipo ?? ''} voci={[{ v: '', nome: 'Nessuna' }, { v: 'linee', nome: 'Linee inclinate' }, { v: 'zigzag', nome: 'Zig zag' }, { v: 'gesso', nome: 'Gesso' }]} cambia={(v) => (v ? su({ tipo: v as Tratti['tipo'], ...(t ? {} : v === 'gesso' ? { spessore: 8 } : {}) }, 'tratti-tipo') : cambia({ tratti: null }, 'tratti-tipo'))} /></Campo>
    {t && <><div className="due"><Cursore nome="Inclinazione" valore={t.angolo} min={0} max={180} base={52} unita="°" cambia={(angolo) => su({ angolo }, 'tratti-angolo')} /><Cursore nome="Fitte" valore={t.fitto} min={0} max={100} base={60} cambia={(fitto) => su({ fitto }, 'tratti-fitto')} /></div><div className="due"><Cursore nome="Spessore delle linee" valore={t.spessore} min={0.5} max={20} passo={0.5} base={3.5} cambia={(spessore) => su({ spessore }, 'tratti-spessore')} /><Cursore nome="Opacità delle linee" valore={t.opacita * 100} min={0} max={100} base={95} unita="%" cambia={(v) => su({ opacita: v / 100 }, 'tratti-opacita')} /></div></>}</>;
}

export function ContornoEditor({ k, cambia }: { k: Contorno; cambia: (x: Partial<Contorno>, gruppo: string) => void }): ReactElement {
  return (
    <>
      <Tendina etichetta="Stile del contorno" valore={k.stile} voci={STILI_CONTORNO} cambia={(stile) => cambia({ stile }, 'stile')} />
      <Colori nome="Colore" valore={k.colore} cambia={(colore) => cambia({ colore }, 'colore')} />
      <Cursore nome="Spessore" valore={k.spessore} min={1} max={30} passo={0.5} base={5} cambia={(spessore) => cambia({ spessore }, 'spessore')} />
      <Cursore nome="Distanza dalla sagoma" valore={k.distanza} min={-30} max={60} base={2} cambia={(distanza) => cambia({ distanza }, 'distanza')} />
      <Cursore nome="Opacità" valore={k.opacita * 100} min={0} max={100} base={100} unita="%" cambia={(v) => cambia({ opacita: v / 100 }, 'opacita')} />
      {k.stile !== 'pulito' && k.stile !== 'tratteggio' && k.stile !== 'alone' && <Cursore nome="Incertezza della mano" valore={k.tremolio} min={0} max={100} base={26} cambia={(tremolio) => cambia({ tremolio }, 'tremolio')} />}
      <Cursore nome="Levigatura" valore={k.leviga} min={0} max={100} base={30} cambia={(leviga) => cambia({ leviga }, 'leviga')} />
      <Cursore nome="Bagliore" valore={k.bagliore} min={0} max={100} base={18} cambia={(bagliore) => cambia({ bagliore }, 'bagliore')} />
      {(k.bagliore > 0 || k.stile === 'alone') && <><Cursore nome="Morbidezza del bagliore" valore={k.sfoca} min={1} max={80} base={10} cambia={(sfoca) => cambia({ sfoca }, 'sfoca')} /><Colori nome="Colore del bagliore" valore={k.coloreBagliore} cambia={(coloreBagliore) => cambia({ coloreBagliore }, 'bagliore-colore')} /></>}
      <Cursore nome="Velo di colore dentro" valore={k.velo * 100} min={0} max={100} base={0} unita="%" cambia={(v) => cambia({ velo: v / 100 }, 'velo')} />
      {k.velo > 0 && <Colori nome="Colore del velo" valore={k.coloreVelo} cambia={(coloreVelo) => cambia({ coloreVelo }, 'velo-colore')} />}
      <TrattiEditor k={k} cambia={cambia} />
      <Cursore nome="Dettagli dentro la sagoma" valore={k.interne ?? 0} min={0} max={100} base={0} cambia={(interne) => cambia({ interne }, 'interne')} />
      <Levetta nome="Solo il profilo esterno" spiega="Ignora i buchi, come lo spazio tra braccio e corpo" attiva={k.soloEsterno} cambia={(soloEsterno) => cambia({ soloEsterno }, 'esterno')} />
      <Levetta nome="Animato" spiega="Si muove qui, in anteprima e nei video" attiva={k.animato} cambia={(animato) => cambia({ animato }, 'animato')} />
      {k.animato && <Cursore nome="Velocità" valore={k.velocita} min={1} max={15} base={5} cambia={(velocita) => cambia({ velocita }, 'velocita')} />}
    </>
  );
}

// ── Tasti ───────────────────────────────────────────────────────────────────────────────────────────────────

export function GlifoEditor({ s, cambia, titolo = 'Aspetto dei tasti' }: { s: StileGlifo; cambia: (x: Partial<StileGlifo>, gruppo: string) => void; titolo?: string }): ReactElement {
  return (
    <Sezione titolo={titolo} parte="stile">
      <Tendina etichetta="Aspetto" valore={s.aspetto} voci={{ pieno: 'Cerchio pieno', anello: 'Cerchio disegnato', pulito: 'Cerchio nitido', tasto: 'Tasto della tastiera', colore: 'Colori del controller' }} cambia={(aspetto) => cambia({ aspetto }, 'aspetto')} />
      <Cursore nome="Grandezza" valore={s.dimensione} min={20} max={180} base={60} cambia={(dimensione) => cambia({ dimensione }, 'dimensione')} />
      {s.aspetto !== 'colore' && <><Colori nome="Colore" valore={s.colore} cambia={(colore) => cambia({ colore }, 'colore')} /><Colori nome="Colore della lettera" valore={s.coloreSegno} cambia={(coloreSegno) => cambia({ coloreSegno }, 'segno')} /></>}
    </Sezione>
  );
}

const nomeGlifo = (g: Glifo): string => (g.genere === 'lettera' ? g.valore : g.genere === 'forma' ? ({ triangolo: '△', quadrato: '□', cerchio: '○', croce: '✕' }[g.valore] ?? g.valore) : g.genere === 'freccia' ? ({ su: '↑', giu: '↓', sinistra: '←', destra: '→', croce: '✥' }[g.valore] ?? g.valore) : g.genere === 'mouse' ? nomeTasto(g) : g.genere === 'tasto' ? `[${g.valore}]` : DISEGNI.find((d) => d.chiave === g.valore)?.nome ?? g.valore);
export function ScegliGlifo({ valore, cambia, etichetta = 'Tasto' }: { valore: Glifo | null; cambia: (g: Glifo) => void; etichetta?: string }): ReactElement {
  const v = valore ? `${valore.genere}:${valore.valore}` : '', noto = GLIFI.some((g) => g.glifi.some((x) => `${x.genere}:${x.valore}` === v));
  return (
    <select className="testo corto" aria-label={etichetta} title={etichetta} value={v} onChange={(e) => { if (e.target.value === 'altro') { void chiediTesto('Un tasto tuo', valore?.valore ?? '', { nome: 'Lettera o nome del tasto', si: 'Usa' }).then((t) => { if (t) cambia({ genere: t.length > 2 ? 'tasto' : 'lettera', valore: t.slice(0, 8) }); }); return; } const [genere, ...r] = e.target.value.split(':'); cambia({ genere: genere as Glifo['genere'], valore: r.join(':') }); }}>
      {!noto && valore && <option value={v}>{nomeGlifo(valore)}</option>}
      {GLIFI.map((g) => <optgroup key={g.gruppo} label={g.gruppo}>{g.glifi.map((x) => <option key={`${x.genere}:${x.valore}`} value={`${x.genere}:${x.valore}`}>{nomeGlifo(x)}</option>)}</optgroup>)}
      <optgroup label="Personale"><option value="altro">Altro…</option></optgroup>
    </select>
  );
}

/** Scelta di un disegno della libreria. */
export function ScegliDisegno({ valore, cambia, nome = 'Icona', nessuno }: { valore: string | null; cambia: (v: string | null) => void; nome?: string; nessuno?: boolean }): ReactElement {
  const [aperto, set] = useState(false);
  return <div className="campo"><span className="nome">{nome}</span><button type="button" className="p" style={{ justifyContent: 'flex-start' }} aria-expanded={aperto} onClick={() => set(!aperto)}>{valore ? <Disegno chiave={valore} lato={26} /> : null}{valore ? DISEGNI.find((d) => d.chiave === valore)?.nome ?? valore : 'Nessuna'}<ChevronDown size={16} className="spinge" /></button>
    {aperto && <div className="mini-disegni">{nessuno && <button type="button" aria-label="Nessuna icona" title="Nessuna" onClick={() => { cambia(null); set(false); }}>–</button>}{DISEGNI.filter((d) => d.categoria !== 'frecce').map((d) => <button key={d.chiave} type="button" aria-label={d.nome} title={d.nome} aria-pressed={valore === d.chiave} onClick={() => { cambia(d.chiave); set(false); }}><Disegno chiave={d.chiave} lato={28} /></button>)}</div>}
  </div>;
}

// ── Frecce ──────────────────────────────────────────────────────────────────────────────────────────────────

const PUNTE = { aperta: 'Aperta', piena: 'Piena', triangolo: 'Triangolo grande', punto: 'Punto', cerchio: 'Cerchio', nessuna: 'Nessuna' } as const;
export function FrecciaEditor({ s, cambia, libera = false }: { s: StileFreccia; cambia: (x: Partial<StileFreccia>, gruppo: string) => void; /** Una freccia per conto suo può cambiare percorso; quella di un nome segue il nome. */ libera?: boolean }): ReactElement {
  return (
    <>
      {libera && <Campo nome="Percorso"><Tendina valore={s.forma ?? 'arco'} voci={{ arco: 'Arco', onda: 'Onda', ricciolo: 'Con un ricciolo', gomito: 'A gomito', uncino: 'Uncino' }} cambia={(forma) => cambia({ forma }, 'forma')} /></Campo>}
      <Colori nome="Colore" valore={s.colore} cambia={(colore) => cambia({ colore }, 'colore')} />
      <div className="due"><Cursore nome="Spessore" valore={s.spessore} min={1} max={24} passo={0.5} base={4.5} cambia={(spessore) => cambia({ spessore }, 'spessore')} /><Cursore nome="Curva" valore={s.curva * 100} min={-160} max={160} base={22} cambia={(v) => cambia({ curva: v / 100 }, 'curva')} /></div>
      <div className="due"><Campo nome="Punta"><Tendina valore={s.punta} voci={PUNTE} cambia={(punta) => cambia({ punta }, 'punta')} /></Campo><Campo nome="All’inizio"><Tendina valore={s.puntaInizio} voci={PUNTE} cambia={(puntaInizio) => cambia({ puntaInizio }, 'punta')} /></Campo></div>
      <div className="due"><Cursore nome="Grandezza punta" valore={s.grandezza} min={6} max={70} base={19} cambia={(grandezza) => cambia({ grandezza }, 'grandezza')} /><Cursore nome="Incertezza" valore={s.tremolio} min={0} max={100} base={18} cambia={(tremolio) => cambia({ tremolio }, 'tremolio')} /></div>
      <Levetta nome="Tratteggiata" attiva={s.tratteggio} cambia={(tratteggio) => cambia({ tratteggio }, 'tratteggio')} />
      <Levetta nome="Segno di gesso" attiva={!!s.gesso} cambia={(gesso) => cambia({ gesso }, 'gesso')} />
    </>
  );
}

// ── Posizione, ordine, allineamento ─────────────────────────────────────────────────────────────────────────

const BORDI: readonly [Bordo, string, ReactElement][] = [['sinistra', 'Allinea a sinistra', <AlignStartVertical key="a" size={18} />], ['centro', 'Centra in orizzontale', <AlignCenterVertical key="b" size={18} />], ['destra', 'Allinea a destra', <AlignEndVertical key="c" size={18} />], ['sopra', 'Allinea in alto', <AlignStartHorizontal key="d" size={18} />], ['mezzo', 'Centra in verticale', <AlignCenterHorizontal key="e" size={18} />], ['sotto', 'Allinea in basso', <AlignEndHorizontal key="f" size={18} />]];

export function Posizione(): ReactElement | null {
  const ed = useEditore(), scelti = useScelti(), p = usePagina(), ids = scelti.map((e) => e.id), e = scelti[0];
  if (!e) return null;
  const uno = scelti.length === 1, soggetti = p.elementi.filter((x) => x.tipo === 'soggetto' && x.maschera), gruppo = scelti.some((x) => x.gruppo), fermo = scelti.every((x) => x.bloccato);
  const num = (nome: string, valore: number, cambia: (v: number) => void, unita = ''): ReactElement => <Campo nome={nome}><input className="testo numero" type="number" step={1} value={Math.round(valore * 10) / 10} aria-label={nome} onChange={(x) => { const v = Number(x.target.value); if (Number.isFinite(v)) cambia(v); }} />{unita && <i>{unita}</i>}</Campo>;
  return (
    <Sezione titolo="Posizione e ordine" parte="posizione">
      {e.tipo !== 'soggetto' && e.tipo !== 'overlay' && <>
        <div className="attrezzini" role="group" aria-label="Allinea">{BORDI.map(([b, t, i]) => <button key={b} type="button" className="pi mini" title={uno ? `${t} nella pagina` : t} aria-label={t} onClick={() => ed.modifica(t, (q) => allinea(q, ids, b, sullaPagina))}>{i}</button>)}
          {scelti.length > 2 && <><button type="button" className="pi mini" title="Distribuisci in orizzontale" aria-label="Distribuisci in orizzontale" onClick={() => ed.modifica('Distribuisci', (q) => distribuisci(q, ids, 'x', sullaPagina))}><AlignHorizontalSpaceAround size={18} /></button><button type="button" className="pi mini" title="Distribuisci in verticale" aria-label="Distribuisci in verticale" onClick={() => ed.modifica('Distribuisci', (q) => distribuisci(q, ids, 'y', sullaPagina))}><AlignVerticalSpaceAround size={18} /></button></>}
        </div>
        {uno && <div className="quattro">{num('X', e.x, (x) => ed.cambia('Sposta', (q) => ({ ...q, x }), 'x'))}{num('Y', e.y, (y) => ed.cambia('Sposta', (q) => ({ ...q, y }), 'y'))}{num('Rotazione', e.rot, (rot) => ed.cambia('Ruota', (q) => ({ ...q, rot }), 'rot'))}{num('Scala %', e.scala * 100, (v) => ed.cambia('Ridimensiona', (q) => ({ ...q, scala: Math.max(4, Math.min(6000, v)) / 100 }), 'scala'))}</div>}
      </>}
      <Cursore nome="Opacità" valore={e.opacita * 100} min={0} max={100} base={100} unita="%" cambia={(v) => ed.cambia('Opacità', (q) => ({ ...q, opacita: v / 100 }), 'opacita')} />
      <div className="attrezzini" role="group" aria-label="Ordine e gruppo">
        {([['cima', 'Porta davanti a tutto', <ArrowUpToLine key="a" size={18} />], ['avanti', 'Porta avanti', <ArrowUp key="b" size={18} />], ['indietro', 'Porta indietro', <ArrowDown key="c" size={18} />], ['fondo', 'Porta dietro a tutto', <ArrowDownToLine key="d" size={18} />]] as const).map(([v, t, i]) => <button key={v} type="button" className="pi mini" title={t} aria-label={t} onClick={() => ed.modifica(t, (q) => riordina(q, ids, v))}>{i}</button>)}
        {!uno && !gruppo && <button type="button" className="pi mini" title="Raggruppa" aria-label="Raggruppa" onClick={() => ed.modifica('Raggruppa', (q) => raggruppa(q, ids))}><Group size={18} /></button>}
        {gruppo && <button type="button" className="pi mini" title="Separa il gruppo" aria-label="Separa il gruppo" onClick={() => ed.modifica('Separa il gruppo', (q) => separaGruppo(q, ids))}><Ungroup size={18} /></button>}
        <button type="button" className="pi mini" title={fermo ? 'Sblocca' : 'Blocca'} aria-label={fermo ? 'Sblocca' : 'Blocca'} aria-pressed={fermo} onClick={() => ed.cambia(fermo ? 'Sblocca' : 'Blocca', (q) => ({ ...q, bloccato: !fermo }))}>{fermo ? <Lock size={18} /> : <LockOpen size={18} />}</button>
        <button type="button" className="pi mini" title="Duplica" aria-label="Duplica" onClick={() => ed.duplica()}><Copy size={18} /></button>
        <button type="button" className="pi mini" title="Elimina" aria-label="Elimina" onClick={() => ed.elimina()}><Trash2 size={18} /></button>
      </div>
      {uno && e.tipo !== 'soggetto' && e.tipo !== 'overlay' && !(e.tipo === 'foto' && e.principale) && soggetti.length > 0 && <Campo nome="Profondità"><select className="testo" value={e.dietro ?? ''} onChange={(x) => ed.cambia('Profondità', (q) => ({ ...q, dietro: x.target.value || null }))}><option value="">Davanti a tutti</option>{soggetti.map((s) => <option key={s.id} value={s.id}>Dietro «{s.nome}»</option>)}</select></Campo>}
      {uno && e.tipo !== 'foto' && e.tipo !== 'soggetto' && e.tipo !== 'overlay' && <Campo nome="Animazione"><Tendina valore={e.anima} voci={{ nessuna: 'Nessuna', tremolio: 'Tratto che vibra', pulsa: 'Pulsa', galleggia: 'Galleggia', lampeggia: 'Lampeggia' } satisfies Record<Animazione, string>} cambia={(anima) => ed.cambia('Animazione', (q) => ({ ...q, anima }))} /></Campo>}
      {uno && haMano(e) && <button type="button" className="p piccolo" onClick={() => ed.cambia('Cambia il tratto', (q) => ({ ...q, seme: nuovoSeme() }))}>Ridisegna il tratto</button>}
    </Sezione>
  );
}
const haMano = (e: Elemento): boolean => ['etichetta', 'prompt', 'scelta', 'glifo', 'adesivo', 'freccia', 'nota', 'overlay', 'soggetto', 'capitolo', 'mirino', 'confronto', 'hud', 'fumetto'].includes(e.tipo) || (e.tipo === 'foto' && ['strappata', 'pennello', 'bordo-mano', 'nastro', 'polaroid'].includes(e.cornice.tipo));
