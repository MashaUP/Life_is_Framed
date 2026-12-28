// Collegamenti tra archivio e componenti: tabelle sempre aggiornate, preferenze, immagini.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { linguaApp } from '../nucleo/lingue.ts';
import { ascolta, leggiValore, metti, prendi, scriviValore, tutti, type NomeTabella, type Tabelle } from '../dati/db.ts';
import { quandoCambiano, trattieniFoto } from '../dati/progetti.ts';
import { indirizzo } from '../dati/risorse.ts';
import { registraPersonale } from '../nucleo/font.ts';
import type { Preferenze, VoceLibreria } from '../dati/tipi-dati.ts';
import type { Id, Tema } from '../nucleo/tipi.ts';
import { linkOra, quandoCambianoLink, type Links } from '../servizi/link.ts';

/** Contenuto di una tabella, riletto quando cambia. Undefined finché non è pronto. */
export function useTabella<T extends NomeTabella>(t: T): Tabelle[T][] | undefined {
  const [v, set] = useState<Tabelle[T][]>();
  useEffect(() => {
    let vivo = true, attesa: ReturnType<typeof setTimeout> | undefined;
    const rileggi = (): void => { clearTimeout(attesa); attesa = setTimeout(() => { void tutti(t).then((x) => { if (vivo) set(x); }).catch(() => { if (vivo) set([]); }); }, 12); };
    rileggi();
    const via = ascolta((e) => { if (e === t) rileggi(); }), via2 = t === 'progetti' ? quandoCambiano(rileggi) : undefined;
    return () => { vivo = false; clearTimeout(attesa); via(); via2?.(); };
  }, [t]);
  return v;
}

/** Scheda che si salva da sola mentre si scrive. Se cambia altrove e qui non c'è niente in sospeso, si aggiorna. */
export function useBozza<T extends NomeTabella>(t: T, iniziale: Tabelle[T], errore: (e: unknown) => void, /** Chiamata dopo ogni salvataggio riuscito, con ciò che è nell'archivio. */ dopo: (v: Tabelle[T]) => void = () => {}): { v: Tabelle[T]; su: (x: Partial<Tabelle[T]>) => void; /** Smette di salvare e restituisce l'ultima versione: serve prima di eliminare. */ ferma: () => Tabelle[T]; ora: { readonly current: Tabelle[T] } } {
  const [v, set] = useState(iniziale), ora = useRef(iniziale), sporca = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), sbaglia = useStabile(errore), riuscito = useStabile(dopo);
  const scrivi = useCallback((): void => { clearTimeout(timer.current); if (!sporca.current) return; sporca.current = false; const x = { ...ora.current, modificato: Date.now() } as Tabelle[T]; void metti(t, x).then(() => riuscito(x), (e: unknown) => { sporca.current = true; sbaglia(e); }); }, [t, sbaglia, riuscito]);
  const su = useCallback((x: Partial<Tabelle[T]>): void => { ora.current = { ...ora.current, ...x }; set(ora.current); sporca.current = true; clearTimeout(timer.current); timer.current = setTimeout(scrivi, 450); }, [scrivi]);
  useEffect(() => { if (!sporca.current && iniziale !== ora.current) { ora.current = iniziale; set(iniziale); } }, [iniziale]);
  useEffect(() => { const via = (): void => { if (document.visibilityState === 'hidden') scrivi(); }; document.addEventListener('visibilitychange', via); return () => { document.removeEventListener('visibilitychange', via); scrivi(); }; }, [scrivi]);
  return { v, su, ora, ferma: () => { clearTimeout(timer.current); sporca.current = false; return ora.current; } };
}

// ── Preferenze ──────────────────────────────────────────────────────────────────────────────────────────────

export const PREFERENZE: Preferenze = {
  tema: 'gesso', lingua: linguaApp(), preferiti: [], recenti: [], coloriRecenti: [], scorciatoie: {}, aggancia: true, guide: true, righelli: false, ai: false, nomiMiei: true, rete: true, secondaCopia: true, animazioni: true, manoSinistra: false,
  mostraSostegno: true, profilo: 'originale', qualita: 92, benvenuto: false, ultimoProgetto: null, catalogo: 0, ultimoBackup: 0, densita: 'standard', barraStretta: false, home: { ordine: [], spenti: ['comincia', 'attivita', 'sfida'] }, impara: { fatti: [], visti: [], spento: false }, vistaCollezione: 'griglia', gruppiCollezione: 'serie', latoCopertine: 0, scena: { quanti: 3, nomi: true, azioni: 2 }, assistente: { acceso: true, livello: 2, permessi: { scena: true, bozze: true, ordine: true, testi: true }, motore: '', modello: '', indirizzo: '', capisce: false, chiede: true, tetto: 60, ricorda: true }, ordineCollezione: { per: 'uscita', crescente: true },
};
/** Fino alla 1.3 «elenco» e «dettagli» erano due viste: adesso sono il catalogo e la libreria. */
const vistaDi = (v: unknown): Preferenze['vistaCollezione'] => (v === 'elenco' ? 'catalogo' : v === 'dettagli' ? 'libreria' : v === 'libreria' || v === 'scaffale' || v === 'catalogo' ? v : 'griglia');
let pref: Preferenze = PREFERENZE, lette = false;
const sentono = new Set<() => void>();
export async function caricaPreferenze(): Promise<Preferenze> {
  try { const v = await leggiValore<Partial<Preferenze>>('preferenze', {}), a = PREFERENZE.assistente; pref = { ...PREFERENZE, ...v, assistente: { ...a, ...v.assistente, permessi: { ...a.permessi, ...v.assistente?.permessi } }, vistaCollezione: vistaDi(v.vistaCollezione) }; } catch { /* archivio non disponibile: valori di partenza */ }
  lette = true; for (const f of sentono) f();
  return pref;
}
export const preferenze = (): Preferenze => pref;
export function cambiaPreferenze(x: Partial<Preferenze>): void { pref = { ...pref, ...x }; for (const f of sentono) f(); if (lette) void scriviValore('preferenze', pref).catch(() => { /* l'errore di spazio emerge salvando i progetti */ }); }
export function usePreferenze(): Preferenze { return useSyncExternalStore((f) => { sentono.add(f); return () => { sentono.delete(f); }; }, preferenze); }

export const cambiaAssistente = (x: Partial<Preferenze['assistente']>): void => cambiaPreferenze({ assistente: { ...pref.assistente, ...x } });

/** Vero se le cose si possono muovere da sole: lo decidono il sistema e l'interruttore in Impostazioni. */
export const conMovimento = (): boolean => pref.animazioni && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Apre una finestra del browser. Il cursore va nel campo segnato con «data-primo»; alla chiusura il fuoco torna al comando che l'aveva aperta. */
export function useModale(r: RefObject<HTMLDialogElement | null>): void {
  // Va fatto nel passaggio di layout: alla chiusura la finestra è ancora nella pagina, e solo così il browser può restituire il fuoco
  useLayoutEffect(() => { const d = r.current; if (d && !d.open) d.showModal(); d?.querySelector<HTMLElement>('[data-primo]')?.focus(); return () => d?.close(); }, [r]);
}

export const alternaPreferito = (k: string): void => cambiaPreferenze({ preferiti: pref.preferiti.includes(k) ? pref.preferiti.filter((x) => x !== k) : [k, ...pref.preferiti] });
export const segnaRecente = (k: string): void => { if (pref.recenti[0] !== k) cambiaPreferenze({ recenti: [k, ...pref.recenti.filter((x) => x !== k)].slice(0, 24) }); };
export const segnaColore = (c: string): void => { if (!pref.coloriRecenti.includes(c)) cambiaPreferenze({ coloriRecenti: [c, ...pref.coloriRecenti].slice(0, 8) }); };

export const useLink = (): Links => useSyncExternalStore(quandoCambianoLink, linkOra);

// ── Libreria personale ──────────────────────────────────────────────────────────────────────────────────────

export type VoceDi<T extends VoceLibreria['tipo']> = Extract<VoceLibreria, { tipo: T }>;
export function useLibreria<T extends VoceLibreria['tipo']>(tipo: T): VoceDi<T>[] { const v = useTabella('libreria'); return (v ?? []).filter((x): x is VoceDi<T> => x.tipo === tipo).sort((a, b) => b.creato - a.creato); }
let temiPersonali: readonly Tema[] = [];
const guardanoTemi = new Set<() => void>(), fontAttivi = new Set<Id>();
export const temi = (): readonly Tema[] => temiPersonali;
export const useTemi = (): readonly Tema[] => useSyncExternalStore((f) => { guardanoTemi.add(f); return () => { guardanoTemi.delete(f); }; }, temi);

/** Carica i font importati e i temi personali: prima di disegnare, e ogni volta che la Libreria cambia. */
export async function caricaLibreria(): Promise<void> {
  try {
    const v = await tutti('libreria');
    temiPersonali = v.filter((x): x is VoceDi<'tema'> => x.tipo === 'tema').map((x) => x.dati); for (const f of guardanoTemi) f();
    await Promise.all(v.filter((x): x is VoceDi<'font'> => x.tipo === 'font').map((x) => attivaFont(x).catch(() => { /* un font che non si apre non deve fermare gli altri */ })));
  } catch { /* senza archivio si usano quelli di serie */ }
}
export async function attivaFont(x: VoceDi<'font'>): Promise<void> {
  if (fontAttivi.has(x.id)) return;
  const r = await prendi('risorse', x.dati.risorsa);
  if (!r || fontAttivi.has(x.id)) return; fontAttivi.add(x.id);
  const famiglia = `LF personale ${x.id}`, f = new FontFace(famiglia, await r.blob.arrayBuffer());
  await f.load(); document.fonts.add(f);
  registraPersonale({ chiave: x.dati.chiave, nome: x.nome, famiglia, file: '', peso: 400, gruppo: 'personale', licenza: 'personale' });
}

// ── Immagini ────────────────────────────────────────────────────────────────────────────────────────────────

export function useIndirizzo(id: Id | null | undefined, intera = false): string | null | undefined {
  const [u, set] = useState<{ id: string; url: string | null }>();
  useEffect(() => { if (!id) return; let vivo = true; indirizzo(id, intera).then((url) => { if (vivo) set({ id, url }); }).catch(() => { if (vivo) set({ id, url: null }); }); return () => { vivo = false; }; }, [id, intera]);
  return !id ? null : u?.id === id ? u.url : undefined;
}

/** Quanto è più grande il testo rispetto allo schermo normale: serve a chi disegna in pixel (scena della Home, mappa) per restare in proporzione. */
export const corpo = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

export function useSchermo(domanda: string): boolean { return useSyncExternalStore((f) => { const m = matchMedia(domanda); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(domanda).matches); }
export const useTelefono = (): boolean => useSchermo('(max-width: 820px)');

/** Quante colonne ha adesso una griglia. Se le schede cambiano misura senza che cambi la griglia, «misura» fa ricontare. */
export function useColonne(r: RefObject<HTMLElement | null>, misura = 0): number {
  const [n, set] = useState(4);
  useLayoutEffect(() => { const e = r.current; if (!e) return; const conta = (): void => set(getComputedStyle(e).gridTemplateColumns.split(' ').length); conta(); const o = new ResizeObserver(conta); o.observe(e); return () => o.disconnect(); }, [r, misura]);
  return n;
}

/** Finché questo pezzo è sullo schermo, nessuna scheda butta foto: una bozza o la cronologia di una scena possono citarne che nell'archivio non risultano più usate. */
export function useTrattieniFoto(): void { useEffect(() => { const l = trattieniFoto(); return () => { void l.then((f) => f()); }; }, []); }

/** Funzione sempre aggiornata ma con identità stabile, per gli ascoltatori globali. */
export function useStabile<A extends unknown[], R>(f: (...a: A) => R): (...a: A) => R { const r = useRef(f); useEffect(() => { r.current = f; }); return useCallback((...a: A) => r.current(...a), []); }
