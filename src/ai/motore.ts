// Porta d'ingresso alle reti neurali: le fa girare in un filo a parte e permette di interromperle davvero (il filo si chiude e basta).
import type { Pixel } from '../maschere/guidata.ts';
import type { Maschera } from '../maschere/maschera.ts';
import { t } from '../nucleo/lingue.ts';
import type { Rett } from '../nucleo/tipi.ts';
import type { Fase, RichiestaAi } from './motore.worker.ts';
import { Interrotto, type Risultato } from './tipi.ts';

const FASI: Record<Fase, string> = { motore: 'Preparo il motore…', modello: 'Preparo il riconoscimento…', cerca: 'Cerco le cose nella foto…', guarda: 'Guardo meglio ogni cosa…', ritaglia: 'Cerco il soggetto…', bordo: 'Rifinisco il bordo…' };
const base = (): string => new URL(import.meta.env.BASE_URL, document.baseURI).href;

let operaio: Worker | null | undefined, conta = 0;
const attese = new Map<number, { si: (v: unknown) => void; no: (e: Error) => void; avanti: ((f: string) => void) | undefined }>();
const chiudi = (e: Error): void => { operaio?.terminate(); operaio = undefined; for (const a of attese.values()) a.no(e); attese.clear(); };

function avvia(): Worker | null {
  if (operaio !== undefined) return operaio;
  try {
    const w = new Worker(new URL('./motore.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; v?: unknown; errore?: string; fase?: Fase }>) => { const a = attese.get(e.data.id); if (!a) return; if (e.data.fase) { a.avanti?.(t(FASI[e.data.fase])); return; } attese.delete(e.data.id); if (e.data.errore) a.no(new Error(t(e.data.errore))); else a.si(e.data.v); };
    w.onerror = () => chiudi(new Error(t('Il riconoscimento si è interrotto. Riprova.')));
    operaio = w;
  } catch { operaio = null; }
  return operaio;
}

async function chiedi<T>(r: RichiestaAi, avanti?: (f: string) => void, segnale?: AbortSignal): Promise<T> {
  if (segnale?.aborted) throw new Interrotto();
  const w = avvia();
  if (!w) { const { esegui } = await import('./motore.worker.ts'); await new Promise((q) => setTimeout(q, 30)); return esegui(r, base(), (f) => avanti?.(t(FASI[f]))) as Promise<T>; }
  const ferma = (): void => chiudi(new Interrotto());
  segnale?.addEventListener('abort', ferma, { once: true });
  try { return await new Promise<T>((si, no) => { const id = ++conta; attese.set(id, { si: si as (v: unknown) => void, no, avanti }); w.postMessage({ id, r, base: base() }); }); } finally { segnale?.removeEventListener('abort', ferma); }
}

/** Ritaglia il soggetto principale, o quello dentro un riquadro. */
export const ritagliaSoggetto = (foto: Pixel, riquadro: Rett | null, avanti?: (f: string) => void, segnale?: AbortSignal): Promise<Maschera> => chiedi({ op: 'soggetto', foto, riquadro }, avanti, segnale);
/** Come la rete vede una parte della foto: serve a imparare un nome. */
export const firma = (foto: Pixel, riquadro: Rett): Promise<Int8Array> => chiedi({ op: 'firma', foto, riquadro });
/** Riconosce le cose nella foto. */
export const riconosci = (foto: Pixel, avanti?: (f: string) => void, segnale?: AbortSignal): Promise<Risultato> => chiedi({ op: 'cose', foto }, avanti, segnale);
