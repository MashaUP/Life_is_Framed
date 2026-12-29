// Una foto dopo l'altra: si scelgono tante foto, se ne lavora una alla volta e «Prossima» apre quella dopo con lo stesso aspetto. La coda resta nell'archivio: si interrompe e si riprende quando si vuole.
import { useEffect, useState } from 'react';
import { ascolta, leggiValore, scriviValore, togli } from '../dati/db.ts';
import { conStileDi } from '../modelli/serie.ts';
import { paginaDaFoto } from '../modelli/pagine.ts';
import { cambiaModo } from '../modelli/modi.ts';
import { nuovoId } from '../nucleo/id.ts';
import { t } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';
import { avvisa } from './avvisi.tsx';
import type { FotoLetta } from './comuni.tsx';
import type { Editore } from './editor/stato.ts';
import { salvaNuovo } from './nuovi.ts';
import { vai } from './percorso.ts';

const CASSETTO = 'coda-foto';
export interface Coda { foto: FotoLetta[]; /** Quante erano all'inizio. */ tot: number; /** L'ultimo progetto aperto da qui: chi riprende ricomincia da lì. */ progettoId: Id | null }
const buona = (v: unknown): Coda | null => { const x = v as Coda | null; return x && Array.isArray(x.foto) && typeof x.tot === 'number' ? { foto: x.foto.filter((f) => typeof f?.id === 'string'), tot: x.tot, progettoId: typeof x.progettoId === 'string' ? x.progettoId : null } : null; };
export const leggiCoda = async (): Promise<Coda | null> => buona(await leggiValore<unknown>(CASSETTO, null));
export const buttaCoda = (): Promise<void> => togli('valori', CASSETTO);
export function useCoda(): Coda | null {
  const [v, set] = useState<Coda | null>(null);
  useEffect(() => { let vivo = true; const f = (): void => { void leggiCoda().then((x) => { if (vivo) set(x); }).catch(() => { /* senza archivio non c'è una coda */ }); }; f(); const via = ascolta((e) => { if (e === 'valori') f(); }); return () => { vivo = false; via(); }; }, []);
  return v;
}

const data = (f: FotoLetta): { data?: string } => (f.scatto ? { data: f.scatto.slice(0, 10) } : {});
/** Comincia dalla prima foto; le altre aspettano. */
export async function avviaCoda(l: readonly FotoLetta[]): Promise<void> {
  const [prima, ...resto] = l; if (!prima) return;
  const p = await salvaNuovo('scena', [paginaDaFoto(prima)], data(prima)); await scriviValore(CASSETTO, { foto: resto, tot: l.length, progettoId: p.id } satisfies Coda); vai(`/progetto/${p.id}?apri=soggetti`);
}
/** Chiude la scena aperta e apre la foto dopo, vestita allo stesso modo. */
export async function prossima(ed: Editore | null): Promise<void> {
  const c = await leggiCoda(), f = c?.foto[0]; if (!c) return; if (!f) { await buttaCoda(); avvisa(t('Era l’ultima: {1} scene fatte.', c.tot)); vai('/editor'); return; }
  const pr = ed?.stato.progetto, nome = t('Scena {1}', 1), base = ed ? conStileDi(ed.pagina, f, nome, nuovoId) : paginaDaFoto(f), pagina = ed && ed.pagina.modo !== 'gioco' ? cambiaModo(base, ed.pagina.modo, ed.tema) : base;
  const n = await salvaNuovo('scena', [pagina], { ...data(f), ...(pr ? { tema: pr.tema, lingua: pr.lingua, tag: pr.tag, luogo: pr.luogo, luogoId: pr.luogoId, giocoId: pr.giocoId } : {}) });
  await scriviValore(CASSETTO, { ...c, foto: c.foto.slice(1), progettoId: n.id } satisfies Coda); vai(`/progetto/${n.id}?apri=soggetti`);
}
