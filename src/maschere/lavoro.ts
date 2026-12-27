// Porta d'ingresso ai calcoli sulle maschere: usa un worker se c'è, altrimenti calcola sul posto.
import type { CampoBordi } from './forbici.ts';
import type { Indicazioni, Pixel } from './guidata.ts';
import type { Richiesta } from './lavoro.worker.ts';
import type { Maschera } from './maschera.ts';

let operaio: Worker | null | undefined, conta = 0, fotoCaricata: Pixel | null = null;
const attese = new Map<number, { si: (v: unknown) => void; no: (e: Error) => void }>();

function avvia(): Worker | null {
  if (operaio !== undefined) return operaio;
  try {
    const w = new Worker(new URL('./lavoro.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; v?: unknown; errore?: string }>) => { const a = attese.get(e.data.id); attese.delete(e.data.id); if (!a) return; if (e.data.errore) a.no(new Error(e.data.errore)); else a.si(e.data.v); };
    w.onerror = () => { for (const a of attese.values()) a.no(new Error('Il calcolo si è interrotto')); attese.clear(); operaio = null; fotoCaricata = null; };
    operaio = w;
  } catch { operaio = null; }
  return operaio;
}

async function chiedi<T>(r: Richiesta): Promise<T> {
  const w = avvia();
  if (!w) { const { esegui } = await import('./lavoro.worker.ts'); await new Promise((q) => setTimeout(q, 16)); return esegui(r) as T; }
  return new Promise<T>((si, no) => { const id = ++conta; attese.set(id, { si: si as (v: unknown) => void, no }); w.postMessage({ id, r }); });
}

async function conFoto(p: Pixel): Promise<void> { if (fotoCaricata !== p) { await chiedi({ op: 'foto', foto: p }); fotoCaricata = p; } }

export const guidato = async (p: Pixel, o: Indicazioni): Promise<Maschera> => { await conFoto(p); return chiedi({ op: 'guidato', o }); };
export const aderisciBordo = async (p: Pixel, m: Maschera, raggio: number, nettezza: number): Promise<Maschera> => { await conFoto(p); return chiedi({ op: 'aderisci', m, raggio, nettezza }); };
export const bacchettaMagica = async (p: Pixel, x: number, y: number, tolleranza: number, contigua: boolean): Promise<Maschera> => { await conFoto(p); return chiedi({ op: 'bacchetta', x, y, tolleranza, contigua }); };
export const bordi = async (p: Pixel): Promise<CampoBordi> => { await conFoto(p); return chiedi({ op: 'bordi' }); };
export const dilataMaschera = (m: Maschera, px: number): Promise<Maschera> => chiedi({ op: 'dilata', m, px });
export const levigaMaschera = (m: Maschera, raggio: number): Promise<Maschera> => chiedi({ op: 'leviga', m, raggio });
export const sfumaMaschera = (m: Maschera, raggio: number): Promise<Maschera> => chiedi({ op: 'sfuma', m, raggio });
export const pulisciMaschera = (m: Maschera): Promise<Maschera> => chiedi({ op: 'pulisci', m });
