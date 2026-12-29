// Navigazione con l'indirizzo dopo il cancelletto (#/diario/linea): funziona su GitHub Pages, in locale e dentro l'app Android.
import { useCallback, useState, useSyncExternalStore } from 'react';

export const leggi = (): string => location.hash.replace(/^#/, '') || '/';
const ascoltatori = new Set<() => void>();
/** Da dove si è arrivati in ogni pagina, e quanto si era scesi: tornando indietro si ritrova tutto com'era. Vale finché l'app resta aperta. */
const origini = new Map<string, string>(), scorse = new Map<string, number>();
const nudo = (p: string): string => p.split('?')[0]!.replace(/^(\/progetto\/[^/]+)\/.*$/, '$1');
let qui = typeof window === 'undefined' ? '/' : nudo(leggi()), torna = false;
function cambiata(): void { const ora = nudo(leggi()); if (ora !== qui) { torna = origini.get(qui) === ora; if (!torna) origini.set(ora, qui); qui = ora; } for (const f of ascoltatori) f(); }
if (typeof window !== 'undefined') addEventListener('hashchange', cambiata);
/** Vero se si è appena tornati in una pagina già aperta, invece di arrivarci da capo. */
export const siTorna = (): boolean => torna;
export const segnaScorsa = (y: number): void => { scorse.set(qui, y); };
export const scorsa = (): number => (torna ? scorse.get(qui) ?? 0 : 0);
/** La pagina da cui si è aperto l'editor. Si saltano gli altri progetti e le schermate di passaggio; null se si è entrati direttamente qui. */
export function daDoveVengo(): string | null { let p = origini.get(qui); for (let i = 0; p && i < 12 && (p.startsWith('/progetto/') || p.startsWith('/condivise')); i++) p = origini.get(p); return p && !p.startsWith('/progetto/') && !p.startsWith('/condivise') ? p : null; }
const ricordi = new Map<string, unknown>();
/** Uno stato che si ritrova tornando indietro: filtri, ricerca, ordine. Arrivando da capo la pagina riparte pulita, a meno di «sempre». */
export function useRicordato<T>(chiave: string, base: T, sempre = false): [T, (v: T | ((p: T) => T)) => void] {
  const [v, set] = useState<T>(() => ((torna || sempre) && ricordi.has(chiave) ? (ricordi.get(chiave) as T) : base));
  return [v, useCallback((x) => set((p) => { const n = typeof x === 'function' ? (x as (p: T) => T)(p) : x; ricordi.set(chiave, n); return n; }), [chiave])];
}

/** Chi ha lavoro non salvato può trattenere la navigazione un momento (l'editor salva prima di uscire). */
let guardia: (() => Promise<boolean>) | null = null;
export const impostaGuardia = (f: (() => Promise<boolean>) | null): void => { guardia = f; };

export function vai(dove: string, sostituisci = false): void {
  const fai = (): void => { if (sostituisci) { history.replaceState(null, '', `#${dove}`); cambiata(); } else location.hash = dove; };
  if (guardia) void guardia().then((si) => { if (si) { guardia = null; fai(); } }); else fai();
}
const ascolta = (f: () => void): (() => void) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; };
export function usePercorso(): string[] { const p = useSyncExternalStore(ascolta, leggi); return p.split('?')[0]!.split('/').filter(Boolean).map(decodeURIComponent); }
export const parametro = (nome: string): string | null => new URLSearchParams(leggi().split('?')[1] ?? '').get(nome);
/** Come `parametro`, ma se ne accorge anche chi è già su quella pagina. `chiudi` lo toglie dall'indirizzo. */
export const useParametro = (nome: string): boolean => useSyncExternalStore(ascolta, () => parametro(nome) !== null);
export const chiudiParametri = (): void => { if (leggi().includes('?')) vai(leggi().split('?')[0]!, true); };
