// Messaggi brevi e richieste di conferma, chiamabili da qualsiasi punto dell'app.
// Un avviso si butta via con il dito, aspetta mentre lo si tocca, e se dice «Annulla» nessun altro avviso lo può scacciare.
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { GenereEliminato } from '../dati/cestino.ts';
import { programmaPulizia, trattieniFoto } from '../dati/progetti.ts';
import { annota } from '../servizi/diagnostica.ts';
import { useVia } from './gesti.ts';
import { RigaLavori } from './RigaLavori.tsx';
import { vibra } from './tatto.ts';
import { useModale } from './usa.ts';
import { t, tn } from '../nucleo/lingue.ts';

interface Azione { nome: string; fai: () => unknown }
interface Avviso { id: number; testo: string; errore: boolean; azione?: Azione; /** Chi ha la stessa chiave prende il suo posto invece di mettersi in fila. */ chiave?: string; dura: number; /** Quanto manca, contato dall'ultima ripartenza. */ resta: number; da: number; fermo: boolean; /** Cresce quando il conto riparte da capo: la linea del tempo ricomincia. */ giro: number; /** Dopo che è sparito, comunque sia sparito. */ finito?: () => void }
let elenco: Avviso[] = [], conta = 0;
const sentono = new Set<() => void>(), sveglie = new Map<number, ReturnType<typeof setTimeout>>();
const emetti = (): void => { for (const f of sentono) f(); };
const su = (id: number, x: Partial<Avviso>): void => { elenco = elenco.map((a) => (a.id === id ? { ...a, ...x } : a)); emetti(); };

/** Gli ultimi messaggi, per chi ne butta via uno troppo in fretta. Restano in memoria: chiudendo l'app spariscono, e nel report non entrano. */
export interface Detto { testo: string; errore: boolean; quando: number }
let detti: readonly Detto[] = [];
export const ultimiMessaggi = (): readonly Detto[] => detti;
export const useMessaggi = (): readonly Detto[] => useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, ultimiMessaggi);

/** «dopo» è l'azione ancora in corso: ciò che l'avviso teneva da parte si lascia andare solo quando è finita. */
function chiudi(id: number, dopo: unknown = undefined): void {
  const a = elenco.find((x) => x.id === id); if (!a) return;
  clearTimeout(sveglie.get(id)); sveglie.delete(id); elenco = elenco.filter((x) => x.id !== id); emetti();
  if (a.finito) void Promise.resolve(dopo).then(a.finito, a.finito);
}
function conta1(a: Avviso): void { clearTimeout(sveglie.get(a.id)); if (a.resta < 1e7) sveglie.set(a.id, setTimeout(() => chiudi(a.id), a.resta)); }
/** Il conto si ferma finché un dito, il mouse o la tastiera sono sull'avviso. */
function pausa(id: number, si: boolean): void {
  const a = elenco.find((x) => x.id === id); if (!a || a.fermo === si) return;
  if (si) { clearTimeout(sveglie.get(id)); su(id, { fermo: true, resta: Math.max(0, a.resta - (performance.now() - a.da)) }); return; }
  const resta = Math.max(1200, a.resta), n = { ...a, fermo: false, resta, da: performance.now() }; su(id, n); conta1(n);
}

/** Mostra un messaggio per qualche secondo. Restituisce come toglierlo prima. */
export function avvisa(testo: string, x: { errore?: boolean; azione?: Azione; dura?: number; chiave?: string; finito?: () => void } = {}): () => void {
  const dura = x.dura ?? (x.errore ? 8000 : x.azione ? 7000 : 3600), errore = x.errore ?? false, stesso = elenco.find((a) => (x.chiave ? a.chiave === x.chiave : !a.azione && !x.azione && a.testo === testo)), id = stesso?.id ?? ++conta;
  const n: Avviso = { id, testo, errore, dura, resta: dura, da: performance.now(), fermo: false, giro: (stesso?.giro ?? 0) + 1, ...(x.azione ? { azione: x.azione } : {}), ...(x.chiave ? { chiave: x.chiave } : {}), ...(x.finito ? { finito: x.finito } : {}) };
  // Tre in tutto. Chi offre «Annulla» non se ne va mai per fare posto: andrebbe persa l'unica occasione di ripensarci
  const altri = elenco.filter((a) => a.id !== id), muti = altri.filter((a) => !a.azione), via = new Set(muti.slice(0, Math.max(0, altri.length - 2)).map((a) => a.id));
  for (const v of via) clearTimeout(sveglie.get(v));
  elenco = stesso ? elenco.map((a) => (a.id === id ? n : a)) : [...altri.filter((a) => !via.has(a.id)), n];
  detti = [{ testo, errore, quando: Date.now() }, ...detti.filter((d) => d.testo !== testo)].slice(0, 10);
  emetti(); conta1(n);
  return () => chiudi(id);
}
/** Mostra un errore in parole semplici e lo annota nel report diagnostico. Con «riprova» lo si rilancia da lì: solo dove ripetere non fa danni. */
export function segnalaErrore(e: unknown, prima = '', riprova?: () => unknown): void { annota(e); const m = (e as { message?: string } | null)?.message ?? String(e); avvisa(prima ? `${prima} ${m}` : m, { errore: true, ...(riprova ? { dura: 14_000, azione: { nome: t('Riprova'), fai: riprova } } : {}) }); }

const RIPENSAMENTO = 7000;
/** Quante cose dello stesso genere sono state eliminate di fila. */
const TANTE: Record<GenereEliminato, (n: number) => string> = {
  progetto: (n) => tn(n, '{1} progetto eliminato', '{1} progetti eliminati'), diario: (n) => tn(n, '{1} pagina eliminata', '{1} pagine eliminate'), ricordo: (n) => tn(n, '{1} ricordo eliminato', '{1} ricordi eliminati'), luogo: (n) => tn(n, '{1} luogo eliminato', '{1} luoghi eliminati'), sfida: (n) => tn(n, '{1} sfida eliminata', '{1} sfide eliminate'),
  gioco: (n) => tn(n, '{1} gioco eliminato', '{1} giochi eliminati'), copia: (n) => tn(n, '{1} copia eliminata', '{1} copie eliminate'), serie: (n) => tn(n, '{1} serie eliminata', '{1} serie eliminate'), libreria: (n) => tn(n, '{1} pezzo eliminato', '{1} pezzi eliminati'),
};
interface Fila { n: number; generi: Set<GenereEliminato>; passi: (() => Promise<unknown>)[]; lasciano: (() => void)[] }
/** Le eliminazioni fatte di fila, finché il loro avviso è sullo schermo. */
let fila: Fila | null = null;
/** Elimina qualcosa e per qualche secondo lascia ripensarci. «togli» restituisce come rimettere le cose al loro posto.
 *  Con un genere finiscono tra gli eliminati di recente, e più eliminazioni di fila diventano un avviso solo, che le conta e le annulla tutte insieme.
 *  Le foto che non servono più a nessuno si buttano solo quando l'avviso è sparito. */
export async function eliminaPerOra(testo: string, togli: () => Promise<() => Promise<unknown>>, genere: GenereEliminato | null = null, quante = 1): Promise<boolean> {
  const lascia = await trattieniFoto(); let rimetti: () => Promise<unknown>;
  try { rimetti = await togli(); } catch (e) { lascia(); segnalaErrore(e, 'Non sono riuscito a eliminare.'); return false; }
  vibra('via'); const f: Fila = (genere && fila) || { n: 0, generi: new Set(), passi: [], lasciano: [] }; if (genere) { fila = f; f.generi.add(genere); }
  f.n += quante; f.passi.push(rimetti); f.lasciano.push(lascia); const tanti = f.passi.length > 1, uno = f.generi.size === 1 ? [...f.generi][0] : undefined, basta = (): void => { if (fila === f) fila = null; };
  avvisa(!tanti ? testo : uno ? TANTE[uno](f.n) : tn(f.n, '{1} cosa eliminata', '{1} cose eliminate'), {
    dura: RIPENSAMENTO, ...(genere ? { chiave: 'eliminate' } : {}),
    azione: { nome: tanti ? 'Annulla tutto' : t('Annulla¦passo'), fai: async () => { basta(); try { for (const r of [...f.passi].reverse()) await r(); } catch (e) { segnalaErrore(e, 'Non sono riuscito ad annullare.'); } } },
    finito: () => { basta(); for (const l of f.lasciano) l(); programmaPulizia(0, annota); },
  });
  return true;
}

// ── Dove si mostrano ────────────────────────────────────────────────────────────────────────────────────────

/** I posti riservati agli avvisi: sopra la barra rapida, in cima a una finestra. Sono nella pagina, quindi l'avviso non copre mai un comando. Vale l'ultimo aperto. */
let posti: HTMLElement[] = [];
const guardano = new Set<() => void>();
export function PostoAvvisi({ base = false }: { /** Quello del guscio: vale quando non ce n'è un altro. */ base?: boolean }): ReactElement {
  const r = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const e = r.current!; posti = base ? [e, ...posti] : [...posti, e]; for (const f of guardano) f(); return () => { posti = posti.filter((x) => x !== e); for (const f of guardano) f(); }; }, [base]);
  return <div ref={r} className="posto-avvisi" />;
}
const usePosto = (): HTMLElement | undefined => useSyncExternalStore((f) => { guardano.add(f); return () => { guardano.delete(f); }; }, () => posti.at(-1));

function Uno({ a }: { a: Avviso }): ReactElement {
  const via = useVia(() => chiudi(a.id), (si) => pausa(a.id, si)), scade = a.dura < 1e7 && !!a.azione;
  return (
    <div className={`avviso${a.errore ? ' errore' : ''}`} {...via} onPointerEnter={(e) => { if (e.pointerType === 'mouse') pausa(a.id, true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') pausa(a.id, false); }} onFocus={(e) => { if (e.target.matches(':focus-visible')) pausa(a.id, true); }} onBlur={() => pausa(a.id, false)}>
      <span>{a.testo}</span>
      {a.azione && <button type="button" onClick={() => { const p = a.azione!.fai(); chiudi(a.id, p); }}>{a.azione.nome}</button>}
      <button type="button" className="chiude" aria-label="Chiudi" onClick={() => chiudi(a.id)}><X size={16} /></button>
      {scade && <i key={a.giro} className="tempo-avviso" style={{ animationDuration: `${a.dura}ms`, animationPlayState: a.fermo ? 'paused' : 'running' }} />}
    </div>
  );
}
export function Avvisi(): ReactElement {
  const posto = usePosto(), v = useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, () => elenco);
  const messaggi = <div className={`avvisi${posto ? ' a-posto' : ''}`} role="status" aria-live="polite"><RigaLavori />{v.map((a) => <Uno key={a.id} a={a} />)}</div>;
  return posto ? createPortal(messaggi, posto) : messaggi;
}

// ── Conferme ────────────────────────────────────────────────────────────────────────────────────────────────

interface Domanda { titolo: string; testo?: string; si: string; no?: string; pericolo?: boolean; campo?: { nome: string; valore: string; segnaposto?: string; segreto?: boolean } }
let attesa: { d: Domanda; rispondi: (v: string | null) => void } | null = null;
const chiede = new Set<() => void>();
function chiediTutto(d: Domanda): Promise<string | null> { return new Promise((si) => { attesa?.rispondi(null); attesa = { d, rispondi: (v) => { attesa = null; for (const f of chiede) f(); si(v); } }; for (const f of chiede) f(); }); }
export const conferma = async (d: Omit<Domanda, 'campo'>): Promise<boolean> => (await chiediTutto(d)) !== null;
/** Chiede un testo; null se la persona rinuncia. */
export const chiediTesto = (titolo: string, valore = '', x: { nome?: string; si?: string; testo?: string; segnaposto?: string; segreto?: boolean } = {}): Promise<string | null> => chiediTutto({ titolo, si: x.si ?? 'Salva', ...(x.testo ? { testo: x.testo } : {}), campo: { nome: x.nome ?? 'Nome', valore, ...(x.segnaposto ? { segnaposto: x.segnaposto } : {}), ...(x.segreto ? { segreto: true } : {}) } });

/** Chiude un modulo. Se dentro c'è qualcosa di non salvato lo chiede prima: basta un tocco fuori posto, o il tasto indietro del telefono, per perdere una pagina intera. */
export async function chiudiModulo(prima: unknown, adesso: unknown, chiudi: () => void): Promise<void> {
  if (JSON.stringify(prima) === JSON.stringify(adesso) || (await conferma({ titolo: 'Buttare via quello che hai scritto?', testo: 'Le modifiche in questa finestra non sono ancora salvate.', si: 'Butta via', no: 'Continua a scrivere', pericolo: true }))) chiudi();
}

export function Conferme(): ReactElement | null {
  const a = useSyncExternalStore((f) => { chiede.add(f); return () => { chiede.delete(f); }; }, () => attesa);
  return a ? <Una key={a.d.titolo + (a.d.campo?.valore ?? '')} d={a.d} rispondi={a.rispondi} /> : null;
}

function Una({ d, rispondi }: { d: Domanda; rispondi: (v: string | null) => void }): ReactElement {
  const r = useRef<HTMLDialogElement>(null), [v, set] = useState(d.campo?.valore ?? '');
  useModale(r);
  return createPortal( // dopo le altre finestre anche nella pagina, non solo sullo schermo
    <dialog ref={r} className="finestra stretta" onCancel={(e) => { e.preventDefault(); rispondi(null); }} aria-label={d.titolo}>
      <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (d.campo && !v.trim()) return; rispondi(d.campo ? v.trim() : ''); }} style={{ display: 'contents' }}>
        <header><h2>{d.titolo}</h2></header><PostoAvvisi />
        <div className="corpo colonna">
          {d.testo && <p className="tenue">{d.testo}</p>}
          {d.campo && <label className="campo"><span className="nome">{d.campo.nome}</span><input className="testo" data-primo type={d.campo.segreto ? 'password' : 'text'} autoComplete="off" value={v} placeholder={d.campo.segnaposto} maxLength={120} onChange={(e) => set(e.target.value)} onFocus={(e) => e.target.select()} /></label>}
        </div>
        <footer>
          <button type="button" className="p vuoto" onClick={() => rispondi(null)}>{d.no ?? 'Annulla'}</button>
          <button type="submit" className={`p ${d.pericolo ? 'pericolo' : 'primo'}`} data-primo={(!d.campo && !d.pericolo) || undefined}>{d.si}</button>
        </footer>
      </form>
    </dialog>, document.body,
  );
}
