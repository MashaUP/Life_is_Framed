// Navigazione con l'indirizzo dopo il cancelletto (#/diario/linea): funziona su GitHub Pages, in locale e dentro l'app Android.
import { useSyncExternalStore } from 'react';

export const leggi = (): string => location.hash.replace(/^#/, '') || '/';
const ascoltatori = new Set<() => void>();
if (typeof window !== 'undefined') addEventListener('hashchange', () => { for (const f of ascoltatori) f(); });

/** Chi ha lavoro non salvato può trattenere la navigazione un momento (l'editor salva prima di uscire). */
let guardia: (() => Promise<boolean>) | null = null;
export const impostaGuardia = (f: (() => Promise<boolean>) | null): void => { guardia = f; };

export function vai(dove: string, sostituisci = false): void {
  const fai = (): void => { if (sostituisci) { history.replaceState(null, '', `#${dove}`); for (const f of ascoltatori) f(); } else location.hash = dove; };
  if (guardia) void guardia().then((si) => { if (si) { guardia = null; fai(); } }); else fai();
}
export function usePercorso(): string[] { const p = useSyncExternalStore((f) => { ascoltatori.add(f); return () => { ascoltatori.delete(f); }; }, leggi); return p.split('?')[0]!.split('/').filter(Boolean).map(decodeURIComponent); }
export const parametro = (nome: string): string | null => new URLSearchParams(leggi().split('?')[1] ?? '').get(nome);
