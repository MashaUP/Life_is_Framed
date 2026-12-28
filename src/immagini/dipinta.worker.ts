// Pensa i quadri fuori dal filo principale: due o tre secondi di conti, e intanto l'editor resta fluido.
import { pensa, type Dipinto, type Raster, type StileDipinto } from './dipinta.ts';
import { leggiClassificatore, trovaVolti, type Classificatore, type Volto } from './volti.ts';

export interface Commissione { raster: Raster; stile: StileDipinto; soggetto: Uint8Array | null; /** Dove si trova il file che riconosce i volti. */ volti: string }

let classi: Promise<Classificatore | null> | null = null;
/** Senza questo file si dipinge lo stesso, con meno cura per i volti: alla foto dopo si riprova. */
const classificatore = (dove: string): Promise<Classificatore | null> => (classi ??= fetch(dove).then(async (r) => (r.ok ? leggiClassificatore(await r.arrayBuffer()) : null)).catch(() => null).then((k) => { if (!k) classi = null; return k; }));

/** I volti si cercano su una copia in grigio più piccola: a quella misura bastano e avanzano. */
export function voltiIn({ w, h, dati }: Raster, k: Classificatore): Volto[] {
  const s = Math.max(1, Math.max(w, h) / 720), W = Math.max(1, Math.floor(w / s)), H = Math.max(1, Math.floor(h / s)), g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0, n = 0; for (let j = Math.floor(y * s); j < Math.min(h, (y + 1) * s); j++) for (let i = Math.floor(x * s); i < Math.min(w, (x + 1) * s); i++) { const o = (j * w + i) * 4; v += 0.299 * dati[o]! + 0.587 * dati[o + 1]! + 0.114 * dati[o + 2]!; n++; } g[y * W + x] = v / (n || 1); }
  return trovaVolti(g, W, H, k).map((v) => ({ x: v.x * s, y: v.y * s, lato: v.lato * s, forza: v.forza }));
}

export async function dipingi(c: Commissione): Promise<Dipinto> { const k = await classificatore(c.volti); return pensa(c.raster, c.stile, { volti: k ? voltiIn(c.raster, k) : [], soggetto: c.soggetto }); }

// Lo stesso file funziona anche importato normalmente, se il browser non permette i worker.
const w = globalThis as unknown as { document?: unknown; postMessage: (m: unknown, t?: Transferable[]) => void; onmessage: ((e: MessageEvent<{ id: number; c: Commissione }>) => void) | null };
if (typeof w.document === 'undefined' && typeof w.postMessage === 'function') w.onmessage = (e) => { void dipingi(e.data.c).then((v) => w.postMessage({ id: e.data.id, v }, [v.di.buffer, v.tinte.buffer, v.velo.buffer, v.colpi.buffer] as ArrayBuffer[]), (x: unknown) => w.postMessage({ id: e.data.id, errore: (x as Error).message })); };
