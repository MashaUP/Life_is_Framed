// Le foto HEIC dell'iPhone. Quasi nessun browser le apre: se serve si carica un lettore (libheif), che gira in un filo a parte e solo sul dispositivo.
// Qui dentro la foto diventa un JPEG di qualità alta: così si apre dovunque finisca il backup, e la posizione scritta dal telefono resta fuori.
import type { RispostaHeic } from './heic.worker.ts';

const testo = (b: Uint8Array, da: number, n: number): string => String.fromCharCode(...b.subarray(da, da + n));
const MARCHE = new Set(['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'hevm', 'hevs']);
/** Vero se il file è una foto HEIC: lo dicono i primi byte, non il nome. */
export function eHeic(b: Uint8Array): boolean {
  if (b.length < 16 || testo(b, 4, 4) !== 'ftyp') return false;
  const fine = Math.min(b.length, ((b[0]! << 24) | (b[1]! << 16) | (b[2]! << 8) | b[3]!) >>> 0, 96); let mif = false;
  for (let i = 8; i + 4 <= fine; i += 4) { if (i === 12) continue; const m = testo(b, i, 4); if (MARCHE.has(m)) return true; if (m === 'avif' || m === 'avis') return false; if (m === 'mif1' || m === 'msf1') mif = true; }
  return mif;
}

/** Apre la foto: prima ci prova il browser (Safari sa farlo), poi il lettore. Restituisce un JPEG grande come l'originale. */
export async function daHeic(b: Uint8Array): Promise<Blob> {
  const w = new Worker(new URL('./heic.worker.ts', import.meta.url), { type: 'module' });
  try {
    const r = await new Promise<RispostaHeic>((si, no) => { w.onmessage = (e: MessageEvent<RispostaHeic>) => si(e.data); w.onerror = (e) => no(new Error(e.message || 'heic')); w.postMessage({ b, base: new URL(import.meta.env.BASE_URL, document.baseURI).href }); });
    if (!r.jpeg) throw new Error(r.errore ?? 'heic'); return r.jpeg;
  } finally { w.terminate(); /* le foto grandi occupano centinaia di MB: chiudendo il filo tornano subito libere */ }
}
