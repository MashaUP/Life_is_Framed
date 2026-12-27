// Messaggi brevi e richieste di conferma, chiamabili da qualsiasi punto dell'app.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { programmaPulizia, trattieniFoto } from '../dati/progetti.ts';
import { annota } from '../servizi/diagnostica.ts';
import { useModale } from './usa.ts';
import { t } from '../nucleo/lingue.ts';

interface Avviso { id: number; testo: string; errore: boolean; azione?: { nome: string; fai: () => void } }
let elenco: Avviso[] = [], conta = 0;
const sentono = new Set<() => void>();
const emetti = (): void => { for (const f of sentono) f(); };
const chiudi = (id: number): void => { elenco = elenco.filter((a) => a.id !== id); emetti(); };

/** Mostra un messaggio per qualche secondo. Restituisce come toglierlo prima. */
export function avvisa(testo: string, x: { errore?: boolean; azione?: Avviso['azione']; dura?: number } = {}): () => void {
  const id = ++conta;
  elenco = [...elenco.filter((a) => a.testo !== testo).slice(-2), { id, testo, errore: x.errore ?? false, ...(x.azione ? { azione: x.azione } : {}) }];
  emetti(); setTimeout(() => chiudi(id), x.dura ?? (x.errore ? 8000 : x.azione ? 7000 : 3600));
  return () => { if (elenco.some((a) => a.id === id)) chiudi(id); };
}
/** Mostra un errore in parole semplici e lo annota nel report diagnostico. */
export function segnalaErrore(e: unknown, prima = ''): void { annota(e); const m = (e as { message?: string } | null)?.message ?? String(e); avvisa(prima ? `${prima} ${m}` : m, { errore: true }); }

const RIPENSAMENTO = 7000;
/** Elimina qualcosa e per qualche secondo lascia ripensarci. «togli» restituisce come rimettere le cose al loro posto.
 *  Le foto che non servono più a nessuno si buttano solo quando «Annulla» è sparito. */
export async function eliminaPerOra(testo: string, togli: () => Promise<() => Promise<unknown>>): Promise<boolean> {
  const lascia = await trattieniFoto(); let rimesso: Promise<unknown> = Promise.resolve();
  try {
    const rimetti = await togli();
    avvisa(testo, { dura: RIPENSAMENTO, azione: { nome: t('Annulla¦passo'), fai: () => { rimesso = rimetti().catch((e: unknown) => segnalaErrore(e, 'Non sono riuscito ad annullare.')); } } });
  } catch (e) { lascia(); segnalaErrore(e, 'Non sono riuscito a eliminare.'); return false; }
  setTimeout(() => void rimesso.then(() => { lascia(); programmaPulizia(0, annota); }), RIPENSAMENTO + 300);
  return true;
}

/** L'ultima finestra aperta, se c'è: un messaggio fuori da lì resterebbe coperto dal velo e non si potrebbe toccare. */
function useFinestraSopra(): HTMLElement | null {
  const [f, set] = useState<HTMLElement | null>(null);
  useEffect(() => { const guarda = (): void => set([...document.querySelectorAll<HTMLElement>('body > dialog')].at(-1) ?? null), o = new MutationObserver(guarda); o.observe(document.body, { childList: true }); guarda(); return () => o.disconnect(); }, []);
  return f;
}

export function Avvisi(): ReactElement {
  const sopra = useFinestraSopra();
  const v = useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, () => elenco);
  const messaggi = (
    <div className="avvisi" role="status" aria-live="polite">
      {v.map((a) => (
        <div key={a.id} className={`avviso${a.errore ? ' errore' : ''}`}>
          <span>{a.testo}</span>
          {a.azione && <button type="button" onClick={() => { a.azione!.fai(); chiudi(a.id); }}>{a.azione.nome}</button>}
          {a.errore && <button type="button" aria-label="Chiudi" onClick={() => chiudi(a.id)}><X size={16} /></button>}
        </div>
      ))}
    </div>
  );
  return sopra ? createPortal(messaggi, sopra) : messaggi;
}

// ── Conferme ────────────────────────────────────────────────────────────────────────────────────────────────

interface Domanda { titolo: string; testo?: string; si: string; no?: string; pericolo?: boolean; campo?: { nome: string; valore: string; segnaposto?: string } }
let attesa: { d: Domanda; rispondi: (v: string | null) => void } | null = null;
const chiede = new Set<() => void>();
function chiediTutto(d: Domanda): Promise<string | null> { return new Promise((si) => { attesa?.rispondi(null); attesa = { d, rispondi: (v) => { attesa = null; for (const f of chiede) f(); si(v); } }; for (const f of chiede) f(); }); }
export const conferma = async (d: Omit<Domanda, 'campo'>): Promise<boolean> => (await chiediTutto(d)) !== null;
/** Chiede un testo; null se la persona rinuncia. */
export const chiediTesto = (titolo: string, valore = '', x: { nome?: string; si?: string; testo?: string; segnaposto?: string } = {}): Promise<string | null> => chiediTutto({ titolo, si: x.si ?? 'Salva', ...(x.testo ? { testo: x.testo } : {}), campo: { nome: x.nome ?? 'Nome', valore, ...(x.segnaposto ? { segnaposto: x.segnaposto } : {}) } });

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
        <header><h2>{d.titolo}</h2></header>
        <div className="corpo colonna">
          {d.testo && <p className="tenue">{d.testo}</p>}
          {d.campo && <label className="campo"><span className="nome">{d.campo.nome}</span><input className="testo" data-primo value={v} placeholder={d.campo.segnaposto} maxLength={120} onChange={(e) => set(e.target.value)} onFocus={(e) => e.target.select()} /></label>}
        </div>
        <footer>
          <button type="button" className="p vuoto" onClick={() => rispondi(null)}>{d.no ?? 'Annulla'}</button>
          <button type="submit" className={`p ${d.pericolo ? 'pericolo' : 'primo'}`} data-primo={(!d.campo && !d.pericolo) || undefined}>{d.si}</button>
        </footer>
      </form>
    </dialog>, document.body,
  );
}
