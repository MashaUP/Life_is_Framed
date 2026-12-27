// Calcoli pesanti sulle maschere, fuori dal filo principale: l'editor resta fluido mentre si cerca il bordo.
import { dilata } from './distanza.ts';
import { campoBordi } from './forbici.ts';
import { aderisci, bacchetta, ritagliaGuidato, type Indicazioni, type Pixel } from './guidata.ts';
import { leviga, riempiBuchi, sfuma, togliIsole, type Maschera } from './maschera.ts';

export type Richiesta =
  | { op: 'foto'; foto: Pixel }
  | { op: 'guidato'; o: Indicazioni }
  | { op: 'aderisci'; m: Maschera; raggio: number; nettezza: number }
  | { op: 'bacchetta'; x: number; y: number; tolleranza: number; contigua: boolean }
  | { op: 'bordi' }
  | { op: 'dilata'; m: Maschera; px: number }
  | { op: 'leviga'; m: Maschera; raggio: number }
  | { op: 'sfuma'; m: Maschera; raggio: number }
  | { op: 'pulisci'; m: Maschera };

let foto: Pixel | null = null;

export function esegui(r: Richiesta): unknown {
  const f = (): Pixel => { if (!foto) throw new Error('Manca la foto'); return foto; };
  switch (r.op) {
    case 'foto': foto = r.foto; return true;
    case 'guidato': { const p = f(), m = riempiBuchi(togliIsole(ritagliaGuidato(p, r.o), 0.06), 0.004); return aderisci(p, m, Math.max(p.w, p.h) / 110); }
    case 'aderisci': return aderisci(f(), r.m, r.raggio, r.nettezza);
    case 'bacchetta': return bacchetta(f(), r.x, r.y, r.tolleranza, r.contigua);
    case 'bordi': return campoBordi(f());
    case 'dilata': return dilata(r.m, r.px);
    case 'leviga': return leviga(r.m, r.raggio);
    case 'sfuma': return sfuma(r.m, r.raggio);
    case 'pulisci': return riempiBuchi(togliIsole(r.m, 0.12), 0.02);
  }
}

// Lo stesso file funziona anche importato normalmente, se il browser non permette i worker.
const w = globalThis as unknown as { document?: unknown; postMessage: (m: unknown, t?: Transferable[]) => void; onmessage: ((e: MessageEvent<{ id: number; r: Richiesta }>) => void) | null };
if (typeof w.document === 'undefined' && typeof w.postMessage === 'function') {
  w.onmessage = (e) => {
    try {
      const v = esegui(e.data.r), t: Transferable[] = [];
      if (v && typeof v === 'object') for (const x of Object.values(v)) if (ArrayBuffer.isView(x) && x.buffer instanceof ArrayBuffer) t.push(x.buffer);
      w.postMessage({ id: e.data.id, v }, t);
    } catch (x) { w.postMessage({ id: e.data.id, errore: (x as Error).message }); }
  };
}
