// Dal nome di un suono dell'app («ottobre/3») al suono pronto da mandare alle casse.
import { CAMPIONI, suonoPronto, type Onda } from './sintesi.ts';

/** Come si cita un suono dell'app finché non lo si è aggiunto ai propri. */
export const PRONTO = 'pronto:';
export const leggiRicetta = (r: string): { chiave: string; seme: number } | null => { const m = /^([a-z]{3,20})\/(\d{1,6})$/.exec(r); return m && suonoPronto(m[1]!) ? { chiave: m[1]!, seme: Number(m[2]) } : null; };

let operaio: Worker | null | undefined, conta = 0; const attese = new Map<number, { si: (o: Onda) => void; no: (e: Error) => void }>();
function avvia(): Worker | null {
  if (operaio !== undefined) return operaio;
  try {
    const w = new Worker(new URL('./sintesi.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number } & Partial<Onda>>) => { const a = attese.get(e.data.id); attese.delete(e.data.id); if (e.data.s && e.data.d) a?.si({ s: e.data.s, d: e.data.d }); else a?.no(new Error('Questo suono non esiste in questa versione dell’app.')); };
    w.onerror = () => { for (const a of attese.values()) a.no(new Error('Il suono non si è formato.')); attese.clear(); operaio = null; }; operaio = w;
  } catch { operaio = null; } return operaio;
}
export async function sintetizza(ricetta: string): Promise<AudioBuffer> {
  const r = leggiRicetta(ricetta); if (!r) throw new Error('Questo suono non esiste in questa versione dell’app.');
  const w = avvia(), o = w ? await new Promise<Onda>((si, no) => { const id = ++conta; attese.set(id, { si, no }); w.postMessage({ id, ...r }); }) : suonoPronto(r.chiave)!.fai(r.seme), b = new AudioBuffer({ numberOfChannels: 2, length: o.s.length, sampleRate: CAMPIONI });
  b.copyToChannel(o.s as Float32Array<ArrayBuffer>, 0); b.copyToChannel(o.d as Float32Array<ArrayBuffer>, 1); return b;
}
