// Le azioni su ciò che è scelto, in un elenco solo: le usano la barra sotto il pollice, il menu che si apre tenendo premuto e quello del tasto destro.
// Nella barra stanno al massimo sei azioni, scelte da chi usa l'app; tutte le altre sono sempre in «Altro», con un tocco.
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { AlignCenterHorizontal, AlignCenterVertical, ArrowBigDown, ArrowBigLeft, ArrowBigRight, ArrowBigUp, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Check, ClipboardPaste, Copy, Crop, Eye, EyeOff, FlipHorizontal2, Group, Layers, ListChecks, Lock, LockOpen, Maximize, MoreHorizontal, Move, Paintbrush, Pause, Play, Repeat2, RotateCcw, RotateCw, Scissors, SlidersHorizontal, Sparkles, Stamp, SunMedium, Trash2, Ungroup, X, ZoomIn, ZoomOut } from 'lucide-react';
import { sullaPagina } from '../../disegno/misure.ts';
import { cheCosaRipetere, ripeti, ripetibili, type Ripetibile } from '../../modelli/ripeti.ts';
import { allinea, cambia, muovi, raggruppa, riordina, separaGruppo, siMuove } from '../../modelli/operazioni.ts';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Elemento, ElFoto, ElSoggetto, TipoElemento } from '../../nucleo/tipi.ts';
import { apriAssistente } from '../assistente/porta.ts';
import { Finestra, type VoceMenu } from '../comuni.tsx';
import { useVia } from '../gesti.ts';
import { vibra } from '../tatto.ts';
import { cambiaPreferenze, preferenze, usePreferenze } from '../usa.ts';
import { adesivoDa } from './adesivo.ts';
import { consiglio, basta, rifiuta } from './consigli.ts';
import { giraFoto, specchia } from './Proprieta.tsx';
import { REGOLAZIONI, regolazione, valoreDi } from './regola.ts';
import { NOMI_STRUMENTI } from './Selezione.tsx';
import { copia as copiaLoStile } from './Stile.tsx';
import { Editore, useEditore, usePagina, useStato } from './stato.ts';
import { gestoNuovo } from './tavolo.ts';

/** Ciò che serve sapere per decidere quali azioni hanno senso. */
interface Ora { ed: Editore; uno: Elemento | undefined; l: readonly Elemento[]; rifai: Ripetibile | null }
interface AzioneEl { id: string; nome: (o: Ora) => string; icona: (o: Ora) => ReactElement; vale: (o: Ora) => boolean; fai: (o: Ora) => void; pericolo?: boolean; /** Non si può mettere nella barra: ci sta già da sola, o vale solo in un momento. */ fissa?: boolean }

const foto = (o: Ora): ElFoto | null => (o.uno?.tipo === 'foto' && o.uno.risorsa ? o.uno : null), soggetto = (o: Ora): ElSoggetto | null => (o.uno?.tipo === 'soggetto' ? o.uno : null), principale = (o: Ora): boolean => o.uno?.tipo === 'foto' && o.uno.principale;
const mobili = (o: Ora): Elemento[] => o.l.filter((e) => !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay');
/** Ciò che è cambiato con l'ultimo passo, se si può rifare altrove. */
export function daRifare(ed: Editore): Ripetibile | null { const i = ed.storia.posizione, a = ed.storia.elenco[i - 1]?.stato, b = ed.storia.elenco[i]?.stato; return a && b && ed.stato.progetto === b.progetto ? cheCosaRipetere(a.progetto.pagine[b.indice], b.progetto.pagine[b.indice]) : null; }

export const AZIONI: readonly AzioneEl[] = [
  { id: 'rifai', nome: (o) => t('Ripeti qui: {1}', o.ed.storia.elenco[o.ed.storia.posizione]!.nome), icona: () => <Repeat2 size={18} />, vale: (o) => !!o.rifai && !!o.uno && ripetibili(o.rifai, o.uno).length > 0, fissa: true, fai: (o) => { const r = o.rifai!, nome = o.ed.storia.elenco[o.ed.storia.posizione]!.nome; o.ed.cambia(nome, (e) => ripeti(r, e)); } },
  { id: 'modifica', nome: (o) => (soggetto(o) ? 'Azioni' : 'Modifica'), icona: () => <SlidersHorizontal size={18} />, vale: () => true, fai: ({ ed }) => ed.imposta(ed.telefono ? { foglio: 'proprieta' } : { scheda: 'proprieta' }) },
  { id: 'selezione', nome: () => 'Selezione', icona: () => NOMI_STRUMENTI.get('pennello')!.icona, vale: (o) => !!soggetto(o), fai: ({ ed }) => ed.usa('pennello') },
  { id: 'ritaglia', nome: () => 'Ritaglia', icona: () => <Crop size={18} />, vale: (o) => !!foto(o), fai: ({ ed }) => ed.usa('ritaglia') },
  { id: 'gira', nome: () => 'Gira', icona: () => <RotateCw size={18} />, vale: (o) => !!foto(o), fai: (o) => giraFoto(o.ed, foto(o)!) },
  { id: 'specchia', nome: () => 'Specchia', icona: () => <FlipHorizontal2 size={18} />, vale: (o) => !!foto(o), fai: (o) => specchia(o.ed, foto(o)!) },
  { id: 'duplica', nome: () => 'Duplica', icona: () => <Copy size={18} />, vale: (o) => !principale(o), fai: ({ ed }) => ed.duplica() },
  { id: 'copia', nome: () => 'Copia', icona: () => <Copy size={18} />, vale: () => true, fai: ({ ed }) => ed.copia() },
  { id: 'copia-stile', nome: () => 'Copia stile', icona: () => <Paintbrush size={18} />, vale: (o) => !!o.uno, fai: ({ ed }) => copiaLoStile(ed) },
  { id: 'incolla-stile', nome: () => 'Incolla stile…', icona: () => <ClipboardPaste size={18} />, vale: () => !!Editore.stile, fai: () => document.dispatchEvent(new Event('lif:incolla-stile')) },
  { id: 'davanti', nome: () => 'Davanti', icona: () => <ArrowUpToLine size={18} />, vale: (o) => !principale(o), fai: ({ ed }) => ed.modifica('Porta davanti a tutto', (p) => riordina(p, ed.stato.scelti, 'cima')) },
  { id: 'dietro', nome: () => 'Dietro', icona: () => <ArrowDownToLine size={18} />, vale: (o) => !principale(o), fai: ({ ed }) => ed.modifica('Porta dietro a tutto', (p) => riordina(p, ed.stato.scelti, 'fondo')) },
  { id: 'blocca', nome: (o) => (o.l.every((e) => e.bloccato) ? 'Sblocca' : 'Blocca'), icona: (o) => (o.l.every((e) => e.bloccato) ? <LockOpen size={18} /> : <Lock size={18} />), vale: () => true, fai: ({ ed, l }) => { const v = !l.every((e) => e.bloccato); ed.cambia(v ? 'Blocca' : 'Sblocca', (e) => ({ ...e, bloccato: v })); } },
  { id: 'nascondi', nome: (o) => (o.l.some((e) => e.visibile) ? 'Nascondi' : 'Mostra'), icona: (o) => (o.l.some((e) => e.visibile) ? <EyeOff size={18} /> : <Eye size={18} />), vale: () => true, fai: ({ ed, l }) => { const v = !l.some((e) => e.visibile); ed.cambia(v ? 'Mostra' : 'Nascondi', (e) => ({ ...e, visibile: v })); } },
  { id: 'altre', nome: () => 'Scegline altre', icona: () => <ListChecks size={18} />, vale: (o) => !o.ed.stato.sceglie && !principale(o), fissa: true, fai: ({ ed }) => ed.imposta({ sceglie: true, strumento: 'seleziona', foglio: null }) },
  { id: 'gruppo', nome: (o) => (o.l.length > 1 && !o.l.every((e) => e.gruppo && e.gruppo === o.l[0]!.gruppo) ? 'Raggruppa' : 'Separa'), icona: (o) => (o.l.length > 1 && !o.l.every((e) => e.gruppo && e.gruppo === o.l[0]!.gruppo) ? <Group size={18} /> : <Ungroup size={18} />), vale: (o) => o.l.length > 1 || !!o.uno?.gruppo, fissa: true, fai: ({ ed, l }) => { const insieme = l.length > 1 && !l.every((e) => e.gruppo && e.gruppo === l[0]!.gruppo); ed.modifica(insieme ? 'Raggruppa' : 'Separa il gruppo', (p) => (insieme ? raggruppa(p, ed.stato.scelti) : separaGruppo(p, ed.stato.scelti))); } },
  { id: 'frecce', nome: () => 'Sposta di poco', icona: () => <Move size={18} />, vale: (o) => mobili(o).length > 0, fai: ({ ed }) => { ed.imposta({ foglio: null }); document.dispatchEvent(new Event('lif:frecce')); } },
  { id: 'timbro', nome: () => 'Timbro', icona: () => <Stamp size={18} />, vale: (o) => mobili(o).length > 0 && !principale(o) && o.l.every((e) => e.tipo !== 'mirino' && e.tipo !== 'confronto'), fai: (o) => { const base = mobili(o); vibra('lungo'); o.ed.imposta({ timbro: { base, giro: gestoNuovo('timbro'), n: 0 }, strumento: 'timbro', scelti: [], foglio: null }); } },
  { id: 'adesivo', nome: () => 'Fanne un adesivo', icona: () => <Scissors size={18} />, vale: (o) => !!soggetto(o)?.maschera, fai: (o) => void adesivoDa(o.ed, soggetto(o)!) },
  { id: 'livelli', nome: () => 'Livelli', icona: () => <Layers size={18} />, vale: () => true, fai: ({ ed }) => ed.imposta(ed.telefono ? { foglio: 'livelli' } : { scheda: 'livelli' }) },
  { id: 'chiedi', nome: () => 'Chiedi', icona: () => <Sparkles size={18} />, vale: () => preferenze().assistente.acceso, fai: () => apriAssistente(true) },
  { id: 'elimina', nome: () => 'Elimina', icona: () => <Trash2 size={18} />, vale: () => true, pericolo: true, fai: ({ ed }) => ed.elimina() },
];
const oraDi = (ed: Editore): Ora => ({ ed, uno: ed.scelto, l: ed.sceltiEl, rifai: daRifare(ed) });

// ── Il menu di un elemento ──────────────────────────────────────────────────────────────────────────────────

const NEL_MENU = [['rifai', 'altre', 'gruppo'], ['duplica', 'copia', 'copia-stile', 'incolla-stile', 'timbro', 'adesivo'], ['davanti', 'dietro', 'frecce', 'blocca', 'nascondi'], ['chiedi', 'elimina']] as const;
/** Le voci per ciò che è scelto adesso, a gruppi. */
export function vociElemento(ed: Editore, senza: readonly string[] = []): (VoceMenu | null)[] {
  const o = oraDi(ed), gruppi = NEL_MENU.map((g) => g.flatMap((id) => { const a = AZIONI.find((x) => x.id === id)!; return a.vale(o) && !senza.includes(id) ? [{ nome: a.nome(o), icona: a.icona(o), ...(a.pericolo ? { pericolo: true } : {}), fai: () => a.fai(oraDi(ed)) }] : []; })).filter((g) => g.length);
  return gruppi.flatMap((g, i): (VoceMenu | null)[] => (i ? [null, ...g] : g));
}
/** Le voci di un punto vuoto della scena. */
export function vociVuote(ed: Editore): (VoceMenu | null)[] {
  const f = ed.fotoAttiva;
  return [
    { nome: 'Incolla', icona: <ClipboardPaste size={18} />, spento: !Editore.appunti, fai: () => ed.incolla() }, { nome: 'Seleziona tutto', icona: <ListChecks size={18} />, fai: () => ed.scegli(ed.pagina.elementi.filter((e) => e.visibile && !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay').map((e) => e.id)) },
    ...(f?.risorsa ? [{ nome: 'Scegli la foto', icona: <SlidersHorizontal size={18} />, fai: () => ed.scegli([f.id]) }, { nome: ed.stato.confronto ? 'Torna alla scena' : 'Vedi la foto originale', icona: <Eye size={18} />, fai: () => ed.imposta({ confronto: !ed.stato.confronto }) }] : []),
    { nome: 'Adatta alla finestra', icona: <Maximize size={18} />, fai: () => ed.tavolo?.adatta() },
  ];
}

// ── La barra sotto il pollice ───────────────────────────────────────────────────────────────────────────────

export const MASSIMO_BARRA = 6;
/** L'elenco di partenza, per tipo di elemento. «altro» vale per tutti quelli che non hanno il loro, «tanti» per una scelta multipla. */
const PARTENZA: Record<string, readonly string[]> = { soggetto: ['modifica', 'selezione', 'duplica', 'livelli', 'elimina'], foto: ['modifica', 'ritaglia', 'gira', 'duplica', 'livelli', 'elimina'], tanti: ['modifica', 'duplica', 'livelli', 'elimina'], altro: ['modifica', 'duplica', 'livelli', 'elimina'] };
const famiglia = (e: Elemento | undefined, tanti: boolean): string => (tanti ? 'tanti' : e?.tipo === 'soggetto' || e?.tipo === 'foto' ? e.tipo : 'altro');
const barraDi = (f: string): readonly string[] => preferenze().barraRapida[f] ?? PARTENZA[f]!;

export const Tasto = ({ nome, icona, fai, spento, acceso, className }: { nome: string; icona: ReactNode; fai: () => void; spento?: boolean; acceso?: boolean; className?: string }): ReactElement => <button type="button" className={className} disabled={spento} aria-pressed={acceso} onClick={fai}>{icona}<span>{nome}</span></button>;

/** Sul telefono: le azioni scelte per questo tipo di elemento; «Altro» e «Fatto» restano sempre in fondo, anche quando le altre scorrono. */
export function BarraRapida({ altro }: { altro: (e: HTMLElement) => void }): ReactElement {
  const ed = useEditore(); useStato((s) => s.progetto); useStato((s) => s.scelti); useStato((s) => s.passo); usePreferenze(); const o = oraDi(ed), rifai = AZIONI[0]!, si = barraDi(famiglia(o.uno, o.l.length > 1)).flatMap((id) => { const a = AZIONI.find((x) => x.id === id); return a?.vale(o) ? [a] : []; });
  return (
    <div className="barra-rapida" role="toolbar" aria-label="Azioni rapide">
      <div className="scorre-rapida">{rifai.vale(o) && <Tasto className="spicca" nome="Ripeti qui" icona={rifai.icona(o)} fai={() => rifai.fai(oraDi(ed))} />}{si.map((a) => <Tasto key={a.id} nome={a.nome(o).replace('…', '')} icona={a.icona(o)} fai={() => a.fai(oraDi(ed))} />)}</div>
      <div className="ferma-rapida"><button type="button" aria-haspopup="menu" onClick={(e) => altro(e.currentTarget)}><MoreHorizontal size={18} /><span>{t('Altro¦barra')}</span></button><Tasto nome="Fatto" icona={<Check size={18} />} fai={() => ed.scegli([])} /></div>
    </div>
  );
}

/** Niente è scelto: guardare, incollare, regolare la foto con un dito. */
export function BarraVuota(): ReactElement {
  const ed = useEditore(), p = usePagina(), anima = useStato((s) => s.anima); useStato((s) => s.copiati); const f = ed.fotoAttiva;
  return (
    <div className="barra-rapida" role="toolbar" aria-label="Scena"><div className="scorre-rapida centro">
      <Tasto nome="Livelli" icona={<Layers size={18} />} fai={() => ed.imposta({ foglio: 'livelli' })} /><Tasto nome="Avvicina" icona={<ZoomIn size={18} />} fai={() => ed.tavolo?.zooma(ed.stato.vista.zoom * 1.4)} /><Tasto nome="Allontana" icona={<ZoomOut size={18} />} fai={() => ed.tavolo?.zooma(ed.stato.vista.zoom / 1.4)} /><Tasto nome="Adatta" icona={<Maximize size={18} />} fai={() => ed.tavolo?.adatta()} />
      {Editore.appunti && <Tasto nome="Incolla" icona={<ClipboardPaste size={18} />} fai={() => ed.incolla()} />}
      {f?.risorsa && <Tasto nome="Luce" icona={<SunMedium size={18} />} fai={() => ed.usa('regola', { foglio: null })} />}
      {siMuove(p) && <Tasto nome={anima ? 'Ferma' : 'Anima'} acceso={anima} icona={anima ? <Pause size={18} /> : <Play size={18} />} fai={() => ed.imposta({ anima: !anima })} />}
    </div></div>
  );
}

/** «Scegline altre»: ogni tocco aggiunge o toglie. Qui si legge quante sono e che cosa farne. */
export function BarraSceglie(): ReactElement {
  const ed = useEditore(), scelti = useStato((s) => s.scelti), n = scelti.length, tanti = n > 1, o = oraDi(ed), a = (id: string): AzioneEl => AZIONI.find((x) => x.id === id)!, gruppo = a('gruppo');
  return (
    <div className="barra-strumento">
      <p className="minuto" role="status"><strong>{n ? tn(n, '{1} scelto', '{1} scelti') : t('Niente di scelto')}</strong> Tocca per aggiungere o togliere, trascina per spostarli insieme.</p>
      <div className="barra-rapida"><div className="scorre-rapida">
        <Tasto nome="In colonna" spento={!tanti} icona={<AlignCenterVertical size={18} />} fai={() => ed.modifica('Allinea', (p) => allinea(p, scelti, 'centro', sullaPagina))} /><Tasto nome="In riga" spento={!tanti} icona={<AlignCenterHorizontal size={18} />} fai={() => ed.modifica('Allinea', (p) => allinea(p, scelti, 'mezzo', sullaPagina))} />
        <Tasto nome={gruppo.vale(o) ? gruppo.nome(o) : 'Raggruppa'} spento={!tanti} icona={gruppo.icona(o)} fai={() => gruppo.fai(oraDi(ed))} /><Tasto nome="Duplica" spento={!n} icona={<Copy size={18} />} fai={() => ed.duplica()} /><Tasto nome="Davanti" spento={!n} icona={<ArrowUp size={18} />} fai={() => a('davanti').fai(oraDi(ed))} /><Tasto nome="Dietro" spento={!n} icona={<ArrowDown size={18} />} fai={() => a('dietro').fai(oraDi(ed))} /><Tasto nome="Elimina" spento={!n} icona={<Trash2 size={18} />} fai={() => ed.elimina()} />
      </div><div className="ferma-rapida"><Tasto nome="Fatto" icona={<Check size={18} />} fai={() => ed.imposta({ sceglie: false })} /></div></div>
    </div>
  );
}

/** Quattro frecce: un tocco sposta di un pixel, tenute premute vanno avanti e accelerano. Spostamenti vicini sono un passo solo di «Annulla». */
export function BarraFrecce({ chiudi }: { chiudi: () => void }): ReactElement {
  const ed = useEditore(), scelti = useStato((s) => s.scelti), giro = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(giro.current), []); useEffect(() => { if (!scelti.length) chiudi(); }, [scelti, chiudi]);
  const sposta = (dx: number, dy: number, d: number): void => { const ids = ed.sceltiEl.filter((e) => !e.bloccato && e.tipo !== 'soggetto' && e.tipo !== 'overlay').map((e) => e.id); ed.modifica('Sposta', (p) => cambia(p, ids, (e) => muovi(e, dx * d, dy * d)), `frecce:${ids.join()}`); };
  const F = ({ nome, i, dx, dy }: { nome: string; i: ReactElement; dx: number; dy: number }): ReactElement => <button type="button" className="pi" aria-label={nome} onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (!e.detail) sposta(dx, dy, 1); /* da tastiera */ }} onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); vibra('passo'); sposta(dx, dy, 1); let n = 0; const avanti = (): void => { sposta(dx, dy, ++n > 24 ? 8 : n > 8 ? 3 : 1); giro.current = setTimeout(avanti, 55); }; giro.current = setTimeout(avanti, 380); }} onPointerUp={() => clearTimeout(giro.current)} onPointerCancel={() => clearTimeout(giro.current)}>{i}</button>;
  return <div className="barra-strumento"><p className="minuto">Un tocco sposta di un pixel. Tieni premuto per andare più in là.</p><div className="riga frecce"><F nome="A sinistra" i={<ArrowBigLeft size={22} />} dx={-1} dy={0} /><F nome="In su" i={<ArrowBigUp size={22} />} dx={0} dy={-1} /><F nome="In giù" i={<ArrowBigDown size={22} />} dx={0} dy={1} /><F nome="A destra" i={<ArrowBigRight size={22} />} dx={1} dy={0} /><button type="button" className="p piccolo spinge" onClick={chiudi}><Check size={16} />Fatto</button></div></div>;
}

/** Scorrere sulla foto per regolarla. Le frecce e il cursore fanno la stessa cosa. */
export function BarraRegola(): ReactElement | null {
  const ed = useEditore(), k = useStato((s) => s.regola); usePagina(); useStato((s) => s.scelti); const f = ed.fotoAttiva, attivo = useRef<HTMLButtonElement>(null); useEffect(() => { attivo.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [k]); if (!f) return null;
  const x = regolazione(k), v = valoreDi(f.regolazioni, k), metti = (n: number): void => ed.cambia<ElFoto>(x.nome, (e) => ({ ...e, regolazioni: { ...e.regolazioni, [x.k]: Math.max(x.min, Math.min(100, n)) } }), `reg-${x.k}`, [f.id]);
  return <div className="barra-strumento barra-regola"><p className="minuto">Scorri sulla foto: di lato cambi il valore, in su e in giù cambi regolazione.</p><div className="gettoni">{REGOLAZIONI.map((r) => <button key={r.k} ref={r.k === x.k ? attivo : undefined} type="button" className="gettone" aria-pressed={r.k === x.k} onClick={() => ed.imposta({ regola: r.k })}>{r.nome}{valoreDi(f.regolazioni, r.k) !== 0 && <small> {valoreDi(f.regolazioni, r.k)}</small>}</button>)}</div>
    <div className="riga"><button type="button" className="pi" aria-label={`${x.nome}: meno`} disabled={v <= x.min} onClick={() => metti(v - 5)}>−</button><output className="valore-grande" aria-live="polite">{v > 0 && x.min < 0 ? `+${v}` : v}</output><button type="button" className="pi" aria-label={`${x.nome}: più`} disabled={v >= 100} onClick={() => metti(v + 5)}>+</button>{v !== 0 && <button type="button" className="pi" aria-label="Azzera" title="Azzera" onClick={() => metti(0)}><RotateCcw size={18} /></button>}<button type="button" className="p piccolo spinge" onClick={() => ed.apri('atmosfera', true)}>Tutte</button><button type="button" className="p piccolo primo" onClick={() => ed.usa('seleziona')}><Check size={16} />Fatto</button></div></div>;
}

export function BarraTimbro(): ReactElement | null {
  const ed = useEditore(), x = useStato((s) => s.timbro); if (!x) return null;
  return <div className="barra-strumento"><p className="minuto" role="status">{x.n ? tn(x.n, 'Una copia lasciata. Tocca ancora, o trascina per lasciarne una fila.', '{1} copie lasciate. Tocca ancora, o trascina per lasciarne una fila.') : t('Tocca la scena: ogni tocco lascia una copia di «{1}», un po’ diversa ogni volta.', x.base[0]!.nome)}</p><div className="riga">{x.n > 0 && <button type="button" className="p piccolo" onClick={() => { ed.annulla(); ed.imposta({ timbro: { ...x, giro: gestoNuovo('timbro'), n: 0 }, strumento: 'timbro' }); }}><RotateCcw size={16} />Toglile tutte</button>}<button type="button" className="p piccolo primo spinge" onClick={() => ed.usa('seleziona')}><Check size={16} />Fatto</button></div></div>;
}

/** Una proposta sola, sopra la barra: si tocca, o si butta via con il dito. */
export function Consiglio(): ReactElement | null {
  const ed = useEditore(), scelti = useStato((s) => s.scelti), strumento = useStato((s) => s.strumento), passo = useStato((s) => s.passo); usePagina(); usePreferenze(); const [, rifai] = useState(0), c = strumento === 'seleziona' && passo ? consiglio(ed) : null, chi = ed.stato.progetto.id;
  const via = useVia(() => { if (c && rifiuta(c, chi)) ed.di('Va bene, non propongo più niente'); rifai((n) => n + 1); }); if (!c || (scelti.length > 1)) return null;
  return <div className="consiglio" key={c.id} {...via}><button type="button" className="fai" onClick={() => { basta(c, chi); c.fai(ed); rifai((n) => n + 1); }}><Sparkles size={16} />{c.testo}</button><button type="button" className="pi mini" aria-label="No, grazie" title="No, grazie" onClick={() => { if (rifiuta(c, chi)) ed.di('Va bene, non propongo più niente'); rifai((n) => n + 1); }}><X size={16} /></button></div>;
}

// ── Scegliere che cosa sta nella barra ──────────────────────────────────────────────────────────────────────

const FAMIGLIE: readonly (readonly [string, string, TipoElemento | null])[] = [['soggetto', 'Soggetti', 'soggetto'], ['foto', 'Foto', 'foto'], ['altro', 'Tutto il resto', null], ['tanti', 'Più cose insieme', null]];
const NON_PER: Record<string, readonly string[]> = { soggetto: ['ritaglia', 'gira', 'specchia', 'frecce', 'timbro'], foto: ['selezione', 'adesivo'], altro: ['selezione', 'ritaglia', 'gira', 'specchia', 'adesivo'], tanti: ['selezione', 'ritaglia', 'gira', 'specchia', 'adesivo', 'copia-stile'] };
export function ScegliBarra({ chiudi }: { chiudi: () => void }): ReactElement {
  const { barraRapida } = usePreferenze(), ed = useEditore(), [f, setF] = useState('soggetto'), l = barraDi(f), o: Ora = { ed, uno: undefined, l: [], rifai: null }, tutte = AZIONI.filter((a) => !a.fissa && !NON_PER[f]!.includes(a.id)), imposta = (n: readonly string[]): void => cambiaPreferenze({ barraRapida: { ...barraRapida, [f]: [...n] } }), nome = (a: AzioneEl): string => a.nome(f === 'soggetto' ? { ...o, uno: { tipo: 'soggetto' } as ElSoggetto } : o);
  const sposta = (i: number, di: number): void => { const n = [...l], [x] = n.splice(i, 1); n.splice(i + di, 0, x!); imposta(n); }, dentro = l.flatMap((id) => tutte.filter((a) => a.id === id)), fuori = tutte.filter((a) => !l.includes(a.id));
  return (
    <Finestra titolo="La barra rapida" nome="barra-rapida" chiudi={chiudi} piede={<><button type="button" className="p vuoto" disabled={!barraRapida[f]} onClick={() => { const { [f]: _via, ...resto } = barraRapida; cambiaPreferenze({ barraRapida: resto }); }}><RotateCcw size={16} />Rimetti com’era</button><button type="button" className="p primo spinge" onClick={chiudi}>Fatto</button></>}>
      <div className="colonna"><p className="tenue">Le azioni sotto il pollice, al massimo {MASSIMO_BARRA}. Le altre restano in «Altro».</p>
        <div className="scelte capo" role="group" aria-label="Per che cosa">{FAMIGLIE.map(([v, n]) => <button key={v} type="button" aria-pressed={f === v} onClick={() => setF(v)}>{n}</button>)}</div>
        <ul className="lista-riquadri">{dentro.map((a, i) => <li key={a.id}><span className="riga nome-azione">{a.icona(o)}{nome(a)}</span><button type="button" className="pi mini" aria-label={t('Sposta prima: {1}', nome(a))} disabled={!i} onClick={() => sposta(i, -1)}><ArrowUp size={17} /></button><button type="button" className="pi mini" aria-label={t('Sposta dopo: {1}', nome(a))} disabled={i === dentro.length - 1} onClick={() => sposta(i, 1)}><ArrowDown size={17} /></button><button type="button" className="pi mini" aria-label={t('Togli: {1}', nome(a))} onClick={() => imposta(l.filter((x) => x !== a.id))}><X size={17} /></button></li>)}</ul>
        {fuori.length > 0 && <div className="campo"><span className="nome">{dentro.length >= MASSIMO_BARRA ? 'Per aggiungerne una, prima toglila tra quelle sopra' : 'Aggiungi'}</span><div className="gettoni">{fuori.map((a) => <button key={a.id} type="button" className="gettone" disabled={dentro.length >= MASSIMO_BARRA} onClick={() => imposta([...l, a.id])}>{a.icona(o)}{nome(a)}</button>)}</div></div>}
      </div>
    </Finestra>
  );
}
