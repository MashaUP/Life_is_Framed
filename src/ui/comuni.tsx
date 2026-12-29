// Controlli condivisi da tutte le aree: finestre, cursori, scelte, colori, etichette, immagini.
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Camera, ImageOff, Pipette, Plus, Search, Star, X } from 'lucide-react';
import { importaImmagine } from '../dati/risorse.ts';
import { limita } from '../nucleo/geometria.ts';
import type { Id, TipoRisorsa } from '../nucleo/tipi.ts';
import { avvisa, PostoAvvisi, segnalaErrore } from './avvisi.tsx';
import { Disegno } from './disegno.tsx';
import { fruscio } from './suonini.ts';
import { segnaColore, useColonne, useIndirizzo, useModale, usePreferenze, useSchermo, useStabile, useTrattieniFoto } from './usa.ts';
import { linguaApp, t } from '../nucleo/lingue.ts';

// ── Finestre e menu ─────────────────────────────────────────────────────────────────────────────────────────

/** Schede di sezione. Sul telefono la fila scorre: quella aperta si porta sempre in vista. */
export function Schede({ etichetta, base, voci, attiva }: { etichetta: string; base: string; voci: readonly (readonly [string, string])[]; attiva: string }): ReactElement {
  const r = useRef<HTMLElement>(null);
  useEffect(() => { const n = r.current, a = n?.querySelector<HTMLElement>('[aria-current]'); if (n && a) n.scrollLeft = a.offsetLeft - n.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [attiva]);
  return <nav ref={r} className="schede" aria-label={etichetta}>{voci.map(([v, nome]) => <a key={v} href={`#/${base}${v ? `/${v}` : ''}`} aria-current={v === attiva ? 'page' : undefined}>{nome}</a>)}</nav>;
}

export function Finestra({ titolo, chiudi, children, piede, ampia, stretta, nome }: { titolo: string; chiudi: () => void; children: ReactNode; piede?: ReactNode; ampia?: boolean; stretta?: boolean; nome?: string }): ReactElement {
  const r = useRef<HTMLDialogElement>(null), colori = useContext(CtxColori), qui = useMemo(() => ({ foto: colori.foto, prendi: null }), [colori.foto]); // il contagocce vuole la scena davanti: da una finestra non si può
  useModale(r);
  // Fuori dal punto in cui nasce: così gli stili di ciò che la circonda non la raggiungono
  return createPortal(
    <dialog ref={r} className={`finestra${ampia ? ' ampia' : stretta ? ' stretta' : ''}`} aria-label={titolo} data-nome={nome} onCancel={(e) => { e.preventDefault(); chiudi(); }} onPointerDown={(e) => { if (e.target === r.current) chiudi(); }}>
      <header><h2>{titolo}</h2><button type="button" className="pi spinge" aria-label="Chiudi" onClick={chiudi}><X size={20} /></button></header><PostoAvvisi />
      <CtxColori.Provider value={qui}><div className="corpo">{children}</div></CtxColori.Provider>
      {piede && <footer>{piede}</footer>}
    </dialog>, document.body,
  );
}

export interface VoceMenu { nome: string; icona?: ReactNode; fai?: () => void; pericolo?: boolean; spento?: boolean; tasti?: string }
/** Le voci di un menu, aperte accanto a un pulsante o nel punto dove si è tenuto premuto. */
function Tendone({ voci, dove, dentro, chiudi, etichetta }: { voci: readonly (VoceMenu | null)[]; dove: { x: number; y: number; su: boolean }; dentro: Element; chiudi: (fuoco: boolean) => void; etichetta?: string }): ReactElement {
  const m = useRef<HTMLDivElement>(null), via = useStabile((e: Event): void => { if (!m.current?.contains(e.target as Node)) chiudi(false); }), tasto = useStabile((e: KeyboardEvent): void => {
    if (e.key === 'Escape') { e.stopPropagation(); chiudi(true); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const l = [...(m.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])], i = l.indexOf(document.activeElement as HTMLElement); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); }
  });
  useEffect(() => {
    m.current?.querySelector('button')?.focus({ preventScroll: true });
    const t = setTimeout(() => document.addEventListener('pointerdown', via, true)); document.addEventListener('keydown', tasto, true); addEventListener('resize', via);
    return () => { clearTimeout(t); document.removeEventListener('pointerdown', via, true); document.removeEventListener('keydown', tasto, true); removeEventListener('resize', via); };
  }, [via, tasto]);
  return createPortal(
    <div ref={m} className="menu" role="menu" aria-label={etichetta} style={{ left: dove.x, ...(dove.su ? { bottom: dove.y } : { top: dove.y }) }}>
      {voci.map((v, i) => (v ? <button key={v.nome} type="button" role="menuitem" className={v.pericolo ? 'pericolo' : undefined} disabled={v.spento} onClick={() => { chiudi(true); v.fai?.(); }}>{v.icona}{v.nome}{v.tasti && <span className="tasti">{v.tasti}</span>}</button> : <hr key={`h${i}`} />))}
    </div>, dentro);
}
const quantoAlto = (voci: readonly (VoceMenu | null)[]): number => Math.min(innerHeight * 0.7, voci.length * (matchMedia('(pointer: coarse)').matches ? 45 : 40) + 20);
export function Menu({ voci, etichetta, children, className = 'pi mini' }: { voci: readonly (VoceMenu | null)[]; etichetta: string; children: ReactNode; className?: string }): ReactElement {
  const [dove, set] = useState<{ x: number; y: number; su: boolean } | null>(null), b = useRef<HTMLButtonElement>(null);
  const apri = (): void => { const r = b.current!.getBoundingClientRect(), alto = quantoAlto(voci), su = r.bottom + alto > innerHeight - 8 && r.top > alto; set({ x: limita(r.right - 220, 8, innerWidth - 236), y: su ? innerHeight - r.top + 6 : Math.max(8, Math.min(r.bottom + 6, innerHeight - alto - 8)), su }); };
  return (
    <>
      <button ref={b} type="button" className={className} aria-label={etichetta} title={etichetta} aria-haspopup="menu" aria-expanded={!!dove} onClick={(e) => { e.stopPropagation(); if (dove) set(null); else apri(); }}>{children}</button>
      {dove && <Tendone voci={voci} dove={dove} dentro={b.current?.closest('dialog') ?? document.body} chiudi={(fuoco) => { set(null); if (fuoco) b.current?.focus(); }} />}
    </>
  );
}
/** Un menu nel punto toccato: si apre tenendo premuto, con il tasto destro o con il tasto Menu. Le stesse voci devono stare anche dietro un pulsante. */
export function MenuQui({ x, y, voci, etichetta, chiudi }: { x: number; y: number; voci: readonly (VoceMenu | null)[]; etichetta: string; chiudi: () => void }): ReactElement {
  const alto = quantoAlto(voci), su = y + alto > innerHeight - 8 && y > innerHeight / 2, prima = useRef<Element | null>(null); useEffect(() => { prima.current = document.activeElement; }, []);
  return <Tendone voci={voci} etichetta={etichetta} dove={{ x: limita(x - 110, 8, innerWidth - 236), y: su ? Math.max(8, Math.min(innerHeight - y + 14, innerHeight - alto - 8)) : Math.min(y + 14, innerHeight - alto - 8), su }} dentro={document.querySelector('body > dialog:last-of-type') ?? document.body} chiudi={(fuoco) => { chiudi(); if (fuoco && prima.current instanceof HTMLElement && prima.current.isConnected) prima.current.focus({ preventScroll: true }); }} />;
}

// ── Campi ───────────────────────────────────────────────────────────────────────────────────────────────────

export function Campo({ nome, children, errore, className }: { nome: string; children: ReactNode; errore?: string | undefined; className?: string }): ReactElement {
  return <label className={`campo${className ? ` ${className}` : ''}`}><span className="nome">{nome}</span>{children}{errore && <span className="errore-campo" role="alert">{errore}</span>}</label>;
}
/** Con «autoFocus» il cursore è già qui quando si apre la finestra: React lo proverebbe prima che la finestra sia aperta, quindi lo fa `useModale`. */
export const Testo = ({ autoFocus, ...p }: ComponentPropsWithoutRef<'input'>): ReactElement => <input type="text" autoComplete="off" {...p} data-primo={autoFocus || undefined} className={`testo ${p.className ?? ''}`} />;

/** Area di testo che cresce con il contenuto. */
export function Area(p: ComponentPropsWithoutRef<'textarea'>): ReactElement {
  const r = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const t = r.current; if (!t) return; t.style.height = 'auto'; t.style.height = `${Math.min(420, t.scrollHeight + 2)}px`; }, [p.value]);
  return <textarea ref={r} rows={2} {...p} className={`testo ${p.className ?? ''}`} />;
}

export function Tendina<T extends string>({ valore, voci, cambia, etichetta, ...p }: { valore: T; voci: readonly { v: T; nome: string; gruppo?: string }[] | Record<T, string>; cambia: (v: T) => void; etichetta?: string } & Omit<ComponentPropsWithoutRef<'select'>, 'value' | 'onChange'>): ReactElement {
  const l = Array.isArray(voci) ? (voci as readonly { v: T; nome: string; gruppo?: string }[]) : (Object.entries(voci) as [T, string][]).map(([v, nome]) => ({ v, nome, gruppo: undefined })), gruppi = [...new Set(l.map((x) => x.gruppo))];
  const o = (x: { v: T; nome: string }): ReactElement => <option key={x.v} value={x.v}>{x.nome}</option>;
  return <select aria-label={etichetta} {...p} className="testo" value={valore} onChange={(e) => cambia(e.target.value as T)}>{gruppi.length > 1 ? gruppi.map((g) => <optgroup key={g ?? ''} label={g ?? ''}>{l.filter((x) => x.gruppo === g).map(o)}</optgroup>) : l.map(o)}</select>;
}

export function Cursore({ nome, valore, min, max, passo = 1, cambia, fine, base, unita = '' }: { nome: string; valore: number; min: number; max: number; passo?: number; cambia: (v: number) => void; fine?: () => void; /** Valore di partenza: doppio tocco per tornarci. */ base?: number; unita?: string }): ReactElement {
  const id = useId(), [scritto, set] = useState<string | null>(null), q = (v: number): number => ((v - min) / (max - min)) * 100, zero = min < 0 && max > 0 ? q(0) : 0, p = q(limita(valore, min, max)), cifre = passo < 0.1 ? 2 : passo < 1 ? 1 : 0;
  // Il gesto finisce anche quando nessun dito si alza sul cursore: tastiera, lettori di schermo, tocco interrotto
  const barra = useRef<HTMLInputElement>(null); useEffect(() => { const e = barra.current; if (!e || !fine) return; const f = (): void => fine(); e.addEventListener('change', f); return () => e.removeEventListener('change', f); }, [fine]);
  const conferma = (): void => { if (scritto === null) return; const n = Number(scritto.replace(',', '.').replace(/[^\d.-]/g, '')); if (scritto.trim() && Number.isFinite(n)) { cambia(limita(n, min, max)); fine?.(); } set(null); };
  return (
    <div className="cursore">
      <label className="nome" htmlFor={id}>{nome}</label>
      <input className="valore" inputMode="decimal" aria-label={`${nome}, valore`} value={scritto ?? `${valore.toFixed(cifre).replace('.', ',')}${unita}`} onFocus={(e) => { set(valore.toFixed(cifre)); const t = e.target; requestAnimationFrame(() => t.select()); }} onChange={(e) => set(e.target.value)} onBlur={conferma} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLElement).blur(); e.stopPropagation(); }} />
      <input ref={barra} id={id} type="range" min={min} max={max} step={passo} value={valore} style={{ '--p': `${Math.max(p, zero)}%`, '--da': `${Math.min(p, zero)}%` } as React.CSSProperties} onChange={(e) => cambia(Number(e.target.value))} onPointerUp={fine} onPointerCancel={fine} onKeyUp={fine} onDoubleClick={() => { if (base !== undefined) { cambia(base); fine?.(); } }} />
    </div>
  );
}

export function Levetta({ nome, spiega, attiva, cambia, spenta }: { nome: ReactNode; spiega?: ReactNode; attiva: boolean; cambia: (v: boolean) => void; spenta?: boolean }): ReactElement {
  return <label className="levetta"><input type="checkbox" role="switch" checked={attiva} disabled={spenta} onChange={(e) => cambia(e.target.checked)} /><span>{nome}{spiega && <span className="spiega">{spiega}</span>}</span></label>;
}

export function Scelte<T extends string>({ valore, voci, cambia, etichetta, capo }: { valore: T; voci: readonly { v: T; nome: ReactNode; titolo?: string }[]; cambia: (v: T) => void; etichetta: string; capo?: boolean }): ReactElement {
  return <div className={`scelte${capo ? ' capo' : ''}`} role="group" aria-label={etichetta}>{voci.map((x) => <button key={x.v} type="button" aria-pressed={valore === x.v} title={x.titolo} aria-label={typeof x.nome === 'string' ? undefined : x.titolo} onClick={() => cambia(x.v)}>{x.nome}</button>)}</div>;
}

export const COLORI = ['#ffffff', '#f4efe6', '#a5a8ff', '#8fb7e8', '#ffb98a', '#f4c95d', '#e0474f', '#d2607c', '#7fc58a', '#2b3353', '#10131f'] as const;
/** Nell'editor ogni scelta di colore offre anche quelli della foto e un contagocce: li mette a disposizione chi sta sopra. */
export interface AiutoColori { foto: readonly string[]; /** Fa toccare un punto della scena e consegna il suo colore. */ prendi: ((dopo: (c: string) => void) => void) | null }
export const CtxColori = createContext<AiutoColori>({ foto: [], prendi: null });

export function Colori({ nome, valore, cambia, fine, nessuno }: { nome: string; valore: string | null; cambia: (c: string) => void; fine?: () => void; nessuno?: () => void }): ReactElement {
  const { coloriRecenti } = usePreferenze(), { foto, prendi } = useContext(CtxColori), v = valore?.toLowerCase() ?? null, tutti = [...COLORI, ...coloriRecenti.filter((c) => !(COLORI as readonly string[]).includes(c))].slice(0, 17);
  return (
    <div className="campo"><span className="nome">{nome}</span>
      <div className="colori" role="group" aria-label={nome}>
        {nessuno && <button type="button" aria-pressed={valore === null} aria-label="Nessun colore" title="Nessun colore" onClick={() => { nessuno(); fine?.(); }} style={{ background: 'linear-gradient(135deg, transparent 46%, #ff94a4 46% 54%, transparent 54%)' }} />}
        {tutti.map((c) => <button key={c} type="button" aria-pressed={v === c} aria-label={`Colore ${c}`} title={c} style={{ background: c }} onClick={() => { cambia(c); fine?.(); }} />)}
        <label title="Altro colore"><span className="nascosto">Altro colore</span><input type="color" value={valore ?? '#ffffff'} onChange={(e) => cambia(e.target.value)} onBlur={(e) => { segnaColore(e.target.value); fine?.(); }} /></label>
        {prendi && <button type="button" className="contagocce" aria-label="Prendi un colore dalla scena" title="Prendi un colore dalla scena" onClick={() => prendi((c) => { cambia(c); fine?.(); })}><Pipette size={17} /></button>}
      </div>
      {foto.length > 0 && <div className="colori della-foto" role="group" aria-label={t('{1}: i colori della foto', nome)}><span className="minuto">Dalla foto</span>{foto.map((c) => <button key={c} type="button" aria-pressed={v === c} aria-label={`Colore ${c}`} title={c} style={{ background: c }} onClick={() => { cambia(c); segnaColore(c); fine?.(); }} />)}</div>}
    </div>
  );
}

export function Stelle({ valore, cambia, lato = 22, nome = 'Voto' }: { valore: number; cambia?: (v: number) => void; lato?: number; nome?: string }): ReactElement {
  const una = (i: number): ReactElement => { const q = limita(valore - i, 0, 1) * 100; return <span key={i} style={{ position: 'relative', display: 'inline-block', width: `${lato / 16}rem`, height: `${lato / 16}rem` }}><Star size={lato} color="var(--bruma-su)" fill="var(--notte-giu)" /><span style={{ position: 'absolute', inset: 0, width: `${q}%`, overflow: 'hidden' }}><Star size={lato} color="var(--tramonto)" fill="var(--tramonto)" /></span></span>; };
  if (!cambia) return <span role="img" aria-label={valore ? `${nome}: ${valore.toLocaleString(linguaApp())} su 5` : 'Senza voto'} style={{ display: 'inline-flex', gap: 2 }}>{[0, 1, 2, 3, 4].map(una)}</span>;
  return (
    <span className="riga" style={{ gap: 4 }}>
      <span style={{ position: 'relative', display: 'inline-flex', gap: 2 }}>
        {[0, 1, 2, 3, 4].map(una)}
        <input type="range" min={0} max={5} step={0.5} value={valore} aria-label={`${nome}, da 0 a 5`} aria-valuetext={valore ? `${valore.toLocaleString(linguaApp())} su 5` : 'Senza voto'} onChange={(e) => cambia(Number(e.target.value))} style={{ position: 'absolute', inset: 0, height: '100%', opacity: 0 }} />
      </span>
      {valore > 0 && <button type="button" className="pi mini" aria-label="Togli il voto" onClick={() => cambia(0)}><X size={15} /></button>}
    </span>
  );
}

/** Etichette libere: si aggiungono con Invio o virgola. */
export function CampoEtichette({ nome, valori, cambia, suggerite = [], segnaposto = 'Scrivi e premi Invio' }: { nome: string; valori: readonly string[]; cambia: (v: string[]) => void; suggerite?: readonly string[]; segnaposto?: string }): ReactElement {
  const [t, set] = useState(''), id = useId(), metti = (x: string): void => { const v = x.trim().replace(/,$/, '').trim(); if (v && !valori.includes(v)) cambia([...valori, v]); set(''); };
  return (
    <div className="campo"><label className="nome" htmlFor={id}>{nome}</label>
      {valori.length > 0 && <div className="gettoni">{valori.map((v) => <span key={v} className="gettone" style={{ cursor: 'default' }}>{v}<button type="button" className="pi" aria-label={`Togli ${v}`} onClick={() => cambia(valori.filter((x) => x !== v))}><X size={13} /></button></span>)}</div>}
      <input id={id} className="testo" value={t} placeholder={segnaposto} list={suggerite.length ? `${id}l` : undefined} autoComplete="off" onChange={(e) => { if (e.target.value.endsWith(',')) metti(e.target.value); else set(e.target.value); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); metti(t); } else if (e.key === 'Backspace' && !t && valori.length) cambia(valori.slice(0, -1)); }} onBlur={() => { if (t.trim()) metti(t); }} />
      {suggerite.length > 0 && <datalist id={`${id}l`}>{suggerite.filter((s) => !valori.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>}
    </div>
  );
}

export function Cerca({ valore, cambia, segnaposto = 'Cerca' }: { valore: string; cambia: (v: string) => void; segnaposto?: string }): ReactElement {
  return <div className="cerca"><Search size={17} /><input type="search" className="testo" value={valore} placeholder={segnaposto} aria-label={segnaposto} onChange={(e) => cambia(e.target.value)} /></div>;
}

// ── Immagini ────────────────────────────────────────────────────────────────────────────────────────────────

export function Foto({ id, alt, intera, className, style }: { id: Id | null | undefined; alt: string; intera?: boolean; className?: string; style?: React.CSSProperties }): ReactElement {
  const u = useIndirizzo(id, intera);
  return u ? <img src={u} alt={alt} className={className} style={style} loading="lazy" draggable={false} /> : <span className={`senza ${className ?? ''}`} style={{ display: 'grid', placeItems: 'center', background: '#1b2442', color: 'var(--gesso-3)', ...style }} role="img" aria-label={u === null && id ? 'Immagine mancante' : alt}>{u === null && <ImageOff size={22} />}</span>;
}

/** Su iPhone e iPad le HEIC non si chiedono: così è il sistema a consegnarle già in JPEG. */
const mela = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const FORMATI_FOTO = `image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,image/svg+xml${mela ? '' : ',image/heic,image/heif,.heic,.heif'}`;
/** Le immagini tra i file trascinati o incollati. Di una HEIC molti sistemi non sanno dire il tipo: lo dice il nome. */
export const immaginiTra = (f: Iterable<File> | null | undefined): File[] => [...(f ?? [])].filter((x) => x.type.startsWith('image/') || /\.(heic|heif|avif)$/i.test(x.name));
export interface FotoLetta { id: Id; w: number; h: number; nome: string; scatto: string }
/** Importa una o più immagini. Quelle che non si aprono si dicono una per una, le altre entrano lo stesso. */
/** Con «riprova» l'avviso di una foto che non si è riusciti a leggere offre di riprovare solo con quella: chi l'ha chiesta la porta dove andava. */
export async function leggiFoto(f: readonly File[], tipo: TipoRisorsa = 'foto', riprova?: (x: File) => void): Promise<FotoLetta[]> {
  const v: FotoLetta[] = [];
  for (const x of f) { try { const q = await importaImmagine(x, x.name || 'Foto incollata', tipo); if (q.incompleta) avvisa(`«${x.name}» sembra incompleta: controlla che non manchi un pezzo.`, { dura: 8000 }); v.push({ id: q.risorsa.id, w: q.w, h: q.h, nome: q.risorsa.nome, scatto: q.risorsa.scatto }); } catch (err) { segnalaErrore(err, f.length > 1 ? `«${x.name}»:` : '', riprova && (() => riprova(x))); } }
  if (v.length) fruscio('clic'); return v;
}

/** Pulsante che apre la galleria o i file e importa le immagini scelte. Con «scatta», sui telefoni ce n'è un secondo che apre la fotocamera. */
export function ScegliFoto({ children, dopo, piu, className = 'p', tipo = 'foto', etichetta, scatta }: { children: ReactNode; dopo: (r: FotoLetta[]) => void | Promise<void>; piu?: boolean; className?: string; tipo?: TipoRisorsa; etichetta?: string; scatta?: boolean | 'icona' }): ReactElement {
  const r = useRef<HTMLInputElement>(null), [occupato, set] = useState(false), camera = useRef<HTMLInputElement>(null), dita = useSchermo('(pointer: coarse)');
  const scelti = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) await importa(f);
  };
  const importa = async (f: readonly File[]): Promise<void> => { set(true); const v = await leggiFoto(f, tipo, (x) => void importa([x]).catch((err: unknown) => segnalaErrore(err))); set(false); if (v.length) await dopo(v); };
  return <><button type="button" className={className} aria-label={etichetta} title={etichetta} disabled={occupato} aria-busy={occupato} onClick={() => r.current?.click()}>{occupato ? 'Importo…' : children}</button><input ref={r} type="file" accept={FORMATI_FOTO} multiple={piu} hidden onChange={(e) => void scelti(e)} />{scatta && dita && <><button type="button" className={scatta === 'icona' ? 'pi' : className.includes('passo-rapido') ? 'passo-rapido' : 'p'} aria-label="Scatta una foto" title="Scatta una foto" disabled={occupato} onClick={() => camera.current?.click()}><Camera size={18} />{scatta !== 'icona' && 'Scatta'}</button><input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void scelti(e)} /></>}</>;
}

/** Fila di foto con aggiunta, ordine e rimozione. */
export function FilaFoto({ nome, foto, cambia, tipo = 'foto' }: { nome: string; foto: readonly Id[]; cambia: (v: Id[]) => void; tipo?: TipoRisorsa }): ReactElement {
  useTrattieniFoto();
  return (
    <div className="campo"><span className="nome">{nome}</span>
      <div className="fila-foto">
        {foto.map((id, i) => <div key={id} className="una"><Foto id={id} alt={`Foto ${i + 1}`} /><div className="tasti">{i > 0 && <button type="button" className="pi mini" aria-label="Sposta prima" onClick={() => { const v = [...foto]; [v[i - 1], v[i]] = [v[i]!, v[i - 1]!]; cambia(v); }}>‹</button>}<button type="button" className="pi mini" aria-label="Togli la foto" onClick={() => cambia(foto.filter((x) => x !== id))}><X size={15} /></button></div></div>)}
        <ScegliFoto piu tipo={tipo} className="aggiungi" etichetta="Aggiungi foto" dopo={(v) => cambia([...foto, ...v.map((x) => x.id)])}><Plus size={22} /></ScegliFoto>
      </div>
    </div>
  );
}

/** Invito scritto a mano per quando non c'è ancora niente. */
export function Invito({ disegno, titolo, children, azioni }: { disegno: string; titolo: string; children?: ReactNode; azioni?: ReactNode }): ReactElement {
  return <div className="invito"><Disegno chiave={disegno} lato={92} spessore={4} /><div className="mano">{titolo}</div>{children && <p>{children}</p>}{azioni && <div className="riga capo" style={{ justifyContent: 'center' }}>{azioni}</div>}</div>;
}
/** L'inizio di un elenco lungo: tante schede quante ne servono per riempire le righe, mai meno di «almeno». */
export function Assaggio({ className, almeno, children }: { className: string; almeno: number; children: readonly ReactElement[] }): ReactElement {
  const r = useRef<HTMLDivElement>(null), n = useColonne(r);
  return <div ref={r} className={className}>{children.slice(0, Math.ceil(almeno / n) * n)}</div>;
}
export const Attesa = ({ testo = 'Un momento…' }: { testo?: string }): ReactElement => <div className="attesa"><span className="giro" /><span>{testo}</span></div>;

export const peso = (b: number): string => (b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : b < 1e9 ? `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0).replace('.', ',')} MB` : `${(b / 1e9).toFixed(2).replace('.', ',')} GB`);
export function fa(ms: number): string { const m = Math.round((Date.now() - ms) / 60000); if (m < 1) return t('adesso'); if (m < 60) return `${m} min fa`; const h = Math.round(m / 60); if (h < 24) return h === 1 ? 'un’ora fa' : `${h} ore fa`; const g = Math.round(h / 24); if (g < 7) return g === 1 ? t('ieri') : `${g} giorni fa`; return new Date(ms).toLocaleDateString(linguaApp(), { day: 'numeric', month: 'long', ...(new Date(ms).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }); }
