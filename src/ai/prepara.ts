// Preparazione dell'immagine per la rete neurale. Funzioni pure, provate in tests/unita.
import type { Pixel } from '../maschere/guidata.ts';
import type { Rett } from '../nucleo/tipi.ts';

/** Ritaglia un riquadro normalizzato, allargato di «aria» per lasciare un po' di contesto. */
export function ritaglia(f: Pixel, r: Rett, aria: number): { x: number; y: number; p: Pixel } {
  const ax = r.w * aria, ay = r.h * aria, x0 = Math.max(0, Math.floor((r.x - ax) * f.w)), y0 = Math.max(0, Math.floor((r.y - ay) * f.h)), x1 = Math.min(f.w, Math.ceil((r.x + r.w + ax) * f.w)), y1 = Math.min(f.h, Math.ceil((r.y + r.h + ay) * f.h));
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) d.set(f.dati.subarray(((y + y0) * f.w + x0) * 4, ((y + y0) * f.w + x0 + w) * 4), y * w * 4);
  return { x: x0, y: y0, p: { w, h, dati: d } };
}

/** Immagine quadrata normalizzata come si aspetta U²-Net: canali separati, media e deviazione di ImageNet. */
export function tensore(p: Pixel, lato: number): Float32Array {
  const t = new Float32Array(3 * lato * lato), M = [0.485, 0.456, 0.406], S = [0.229, 0.224, 0.225];
  let max = 1;
  for (let i = 0; i < p.dati.length; i++) if (i % 4 !== 3 && p.dati[i]! > max) max = p.dati[i]!;
  for (let y = 0; y < lato; y++) {
    const v = Math.max(0, Math.min(p.h - 1, ((y + 0.5) * p.h) / lato - 0.5)), y0 = Math.floor(v), y1 = Math.min(p.h - 1, y0 + 1), fy = v - y0;
    for (let x = 0; x < lato; x++) {
      const z = Math.max(0, Math.min(p.w - 1, ((x + 0.5) * p.w) / lato - 0.5)), x0 = Math.floor(z), x1 = Math.min(p.w - 1, x0 + 1), fx = z - x0;
      for (let c = 0; c < 3; c++) {
        const q = (p.dati[(y0 * p.w + x0) * 4 + c]! * (1 - fx) + p.dati[(y0 * p.w + x1) * 4 + c]! * fx) * (1 - fy) + (p.dati[(y1 * p.w + x0) * 4 + c]! * (1 - fx) + p.dati[(y1 * p.w + x1) * 4 + c]! * fx) * fy;
        t[c * lato * lato + y * lato + x] = (q / max - M[c]!) / S[c]!;
      }
    }
  }
  return t;
}
