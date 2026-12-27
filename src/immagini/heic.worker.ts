// Il lettore delle foto HEIC, in un filo a parte: mentre lavora la pagina resta scorrevole. libheif 1.23 (LGPL 3.0) si scarica dall'app stessa, la prima volta che serve.
import libheif from 'libheif-js/libheif-wasm/libheif.js';
import indirizzo from 'libheif-js/libheif-wasm/libheif.wasm?url';

export interface RispostaHeic { jpeg?: Blob; /** «rete» = il lettore non è arrivato, «memoria» = la foto non ci sta. */ errore?: 'rete' | 'rotta' | 'memoria' }

const inJpeg = async (w: number, h: number, metti: (g: OffscreenCanvasRenderingContext2D) => void): Promise<Blob> => { const t = new OffscreenCanvas(w, h), g = t.getContext('2d'); if (!g) throw new RangeError('memoria'); metti(g); return t.convertToBlob({ type: 'image/jpeg', quality: 0.95 }); };

async function apri(b: Uint8Array, base: string): Promise<RispostaHeic> {
  try { const i = await createImageBitmap(new Blob([b as BlobPart], { type: 'image/heic' }), { imageOrientation: 'from-image' }), j = await inJpeg(i.width, i.height, (g) => g.drawImage(i, 0, 0)); i.close(); return { jpeg: j }; } catch { /* questo browser non le conosce */ }
  const r = await fetch(new URL(indirizzo, base)).catch(() => null); if (!r?.ok) return { errore: 'rete' };
  const h = libheif({ wasmBinary: await r.arrayBuffer() }), l = new h.HeifDecoder().decode(b), foto = l.find((x) => x.is_primary()) ?? l[0]; if (!foto) return { errore: 'rotta' };
  const w = foto.get_width(), a = foto.get_height(), dati = await new Promise<ImageData | null>((si) => foto.display(new ImageData(w, a), si)); if (!dati) return { errore: 'rotta' };
  for (const x of l) x.free(); return { jpeg: await inJpeg(w, a, (g) => g.putImageData(dati, 0, 0)) };
}

self.onmessage = (e: MessageEvent<{ b: Uint8Array; base: string }>) => { void apri(e.data.b, e.data.base).catch((x: unknown): RispostaHeic => ({ errore: x instanceof RangeError || /memory|alloc/i.test(String(x)) ? 'memoria' : 'rotta' })).then((r) => postMessage(r)); };
