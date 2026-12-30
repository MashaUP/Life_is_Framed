// Archivio locale su IndexedDB. Una tabella per tipo di dato, transazioni atomiche: un salvataggio interrotto lascia intatta la versione precedente.
import type { Progetto, Risorsa } from '../nucleo/tipi.ts';
import type { Copia, Franchise, Gioco, Luogo, Ricordo, RicordoGioco, Sfida, SfidaFatta, VoceDiario, VoceLibreria } from './tipi-dati.ts';

export const NOME_DB = 'life-is-framed';
export const VERSIONE_DB = 1;

/** Copia precedente di un progetto, per tornare indietro dopo un errore. */
export interface VersioneProgetto { id: string; progettoId: string; quando: number; progetto: Progetto }

export interface Tabelle {
  progetti: Progetto; risorse: Risorsa; versioni: VersioneProgetto; diario: VoceDiario; ricordi: Ricordo; luoghi: Luogo; franchise: Franchise; giochi: Gioco; copie: Copia; ricordiGioco: RicordoGioco;
  sfide: Sfida; sfideFatte: SfidaFatta; libreria: VoceLibreria; valori: { id: string; valore: unknown };
}
export type NomeTabella = keyof Tabelle;
export const TABELLE: readonly NomeTabella[] = ['progetti', 'risorse', 'versioni', 'diario', 'ricordi', 'luoghi', 'franchise', 'giochi', 'copie', 'ricordiGioco', 'sfide', 'sfideFatte', 'libreria', 'valori'];

export class ErroreArchivio extends Error {
  readonly motivo: 'pieno' | 'negato' | 'altro';
  constructor(motivo: 'pieno' | 'negato' | 'altro', messaggio: string) { super(messaggio); this.motivo = motivo; }
}

export function traduciErrore(e: unknown): ErroreArchivio {
  if (e instanceof ErroreArchivio) return e;
  const nome = (e as { name?: string } | null)?.name ?? '', testo = (e as { message?: string } | null)?.message ?? String(e);
  if (nome === 'QuotaExceededError' || /quota|storage.*full|disk/i.test(testo)) return new ErroreArchivio('pieno', 'Lo spazio del browser è finito. Elimina qualche progetto o foto da Impostazioni › Spazio occupato, oppure fai un backup e libera memoria.');
  if (nome === 'SecurityError' || nome === 'InvalidStateError') return new ErroreArchivio('negato', 'Il browser non permette di salvare dati su questo dispositivo. Succede nella navigazione privata o con i cookie bloccati.');
  return new ErroreArchivio('altro', `Salvataggio non riuscito: ${testo}`);
}

let aperto: Promise<IDBDatabase> | null = null;

export function apri(): Promise<IDBDatabase> {
  aperto ??= new Promise<IDBDatabase>((si, no) => {
    let r: IDBOpenDBRequest;
    try { r = indexedDB.open(NOME_DB, VERSIONE_DB); } catch (e) { no(traduciErrore(e)); return; }
    r.onupgradeneeded = () => {
      const db = r.result, t = r.transaction!;
      for (const n of TABELLE) if (!db.objectStoreNames.contains(n)) db.createObjectStore(n, { keyPath: 'id' });
      const v = t.objectStore('versioni');
      if (!v.indexNames.contains('progettoId')) v.createIndex('progettoId', 'progettoId');
    };
    r.onsuccess = () => {
      const db = r.result;
      // Un'altra scheda con una versione più nuova dell'app ha bisogno di aggiornare l'archivio: ci si fa da parte.
      db.onversionchange = () => { db.close(); aperto = null; avvisa('chiuso'); };
      db.onclose = () => { aperto = null; };
      si(db);
    };
    r.onerror = () => no(traduciErrore(r.error));
    r.onblocked = () => avvisa('bloccato');
  }).catch((e: unknown) => { aperto = null; throw e; });
  return aperto;
}

// ── Notifiche ───────────────────────────────────────────────────────────────────────────────────────────────

type Evento = NomeTabella | 'chiuso' | 'bloccato';
const ascoltatori = new Set<(e: Evento) => void>();
const canale = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('life-is-framed');
if (canale) canale.onmessage = (m: MessageEvent<Evento>) => { for (const f of ascoltatori) f(m.data); };
export const ascolta = (f: (e: Evento) => void): (() => void) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; };
function avvisa(e: Evento, fuori = false): void { for (const f of ascoltatori) f(e); if (fuori) canale?.postMessage(e); }

// ── Operazioni ──────────────────────────────────────────────────────────────────────────────────────────────
// Ogni scrittura finisce con «commit()». Senza, il browser conferma solo dopo che la pagina ha letto tutte le risposte: se prima si ricarica, si chiude o Android la ferma, la scrittura viene buttata.
// Con «commit()» la conferma parte insieme ai dati, e la pagina può sparire anche subito dopo.

const promessa = <T>(r: IDBRequest<T>): Promise<T> => new Promise((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(traduciErrore(r.error)); });

export async function prendi<T extends NomeTabella>(t: T, id: string): Promise<Tabelle[T] | undefined> {
  const db = await apri();
  return promessa(db.transaction(t).objectStore(t).get(id) as IDBRequest<Tabelle[T] | undefined>);
}

export async function tutti<T extends NomeTabella>(t: T): Promise<Tabelle[T][]> {
  const db = await apri();
  return promessa(db.transaction(t).objectStore(t).getAll() as IDBRequest<Tabelle[T][]>);
}

export async function chiavi(t: NomeTabella): Promise<string[]> {
  const db = await apri();
  return (await promessa(db.transaction(t).objectStore(t).getAllKeys())) as string[];
}

/** Le righe il cui identificativo comincia così: si leggono solo quelle. */
export async function conPrefisso<T extends NomeTabella>(t: T, inizio: string): Promise<Tabelle[T][]> {
  const db = await apri();
  return promessa(db.transaction(t).objectStore(t).getAll(IDBKeyRange.bound(inizio, `${inizio}\uffff`)) as IDBRequest<Tabelle[T][]>);
}

/** Scorre una tabella senza caricarla tutta in memoria. */
export async function scorri<T extends NomeTabella>(t: T, f: (v: Tabelle[T]) => void): Promise<void> {
  const db = await apri();
  await new Promise<void>((si, no) => {
    const r = db.transaction(t).objectStore(t).openCursor();
    r.onsuccess = () => { const c = r.result; if (!c) { si(); return; } f(c.value as Tabelle[T]); c.continue(); };
    r.onerror = () => no(traduciErrore(r.error));
  });
}

export type Modifica = { [T in NomeTabella]: { t: T; metti: Tabelle[T] } | { t: T; togli: string } }[NomeTabella];

/** Applica più modifiche in una sola transazione: o entrano tutte, o nessuna. */
export async function scrivi(m: readonly Modifica[]): Promise<void> {
  if (!m.length) return;
  const db = await apri(), quali = [...new Set(m.map((x) => x.t))];
  await new Promise<void>((si, no) => {
    let t: IDBTransaction;
    try {
      t = db.transaction(quali, 'readwrite');
      for (const x of m) { const s = t.objectStore(x.t); if ('metti' in x) s.put(x.metti); else s.delete(x.togli); }
      t.commit();
    } catch (e) { no(traduciErrore(e)); return; }
    t.oncomplete = () => si();
    t.onabort = () => no(traduciErrore(t.error));
    t.onerror = () => { /* arriva comunque onabort */ };
  });
  for (const x of quali) avvisa(x, true);
}

export const metti = <T extends NomeTabella>(t: T, v: Tabelle[T]): Promise<void> => scrivi([{ t, metti: v } as Modifica]);
export const togli = (t: NomeTabella, id: string): Promise<void> => scrivi([{ t, togli: id } as Modifica]);

/** Legge una riga, la cambia e la riscrive in una transazione sola: due modifiche ravvicinate, anche da due schede, non si cancellano a vicenda. Restituendo `undefined` resta com'è. */
export async function aggiorna<T extends NomeTabella>(t: T, id: string, f: (v: Tabelle[T] | undefined) => Tabelle[T] | undefined): Promise<void> {
  const db = await apri(); let scritta = false;
  await new Promise<void>((si, no) => {
    let x: IDBTransaction, guasto: unknown; try { x = db.transaction(t, 'readwrite'); } catch (e) { no(traduciErrore(e)); return; }
    const s = x.objectStore(t), r = s.get(id) as IDBRequest<Tabelle[T] | undefined>;
    r.onsuccess = () => { try { const n = f(r.result); if (n !== undefined) { s.put(n); x.commit(); scritta = true; } } catch (e) { guasto = e; x.abort(); } };
    x.oncomplete = () => si();
    x.onabort = () => no(guasto ?? traduciErrore(x.error));
  });
  if (scritta) avvisa(t, true);
}

export async function leggiValore<T>(id: string, base: T): Promise<T> { const v = await prendi('valori', id); return v ? (v.valore as T) : base; }
export const scriviValore = (id: string, valore: unknown): Promise<void> => metti('valori', { id, valore });
export const aggiornaValore = (id: string, f: (v: unknown) => unknown): Promise<void> => aggiorna('valori', id, (v) => ({ id, valore: f(v?.valore) }));

/** Cancella tutto l'archivio (Impostazioni › Cancella tutti i dati). */
export async function svuotaTutto(): Promise<void> {
  const db = await apri();
  await new Promise<void>((si, no) => { const t = db.transaction([...TABELLE], 'readwrite'); for (const n of TABELLE) t.objectStore(n).clear(); t.commit(); t.oncomplete = () => si(); t.onabort = () => no(traduciErrore(t.error)); });
  for (const n of TABELLE) avvisa(n, true);
}

export interface Spazio { usato: number; totale: number; persistente: boolean }
export async function spazio(): Promise<Spazio | null> {
  try {
    const s = await navigator.storage?.estimate?.();
    return s ? { usato: s.usage ?? 0, totale: s.quota ?? 0, persistente: (await navigator.storage.persisted?.()) ?? false } : null;
  } catch { return null; }
}
/** Chiede al browser di non cancellare i dati quando ha poco spazio. */
export async function rendiPersistente(): Promise<boolean> { try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; } }
