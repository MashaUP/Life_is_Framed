// Campo di distanza dal bordo della sagoma: negativo dentro, positivo fuori, in pixel della maschera.
// Permette contorni a qualsiasi distanza e di allargare o stringere la selezione senza spigoli.
import type { Maschera } from './maschera.ts';

const INF = 1e12;

/** Trasformata di distanza esatta in una dimensione (Felzenszwalb e Huttenlocher). */
function riga(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number): void {
  let k = 0;
  v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k]!;
      s = (f[q]! - f[r]! + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k]! && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1]! < q) k++; const r = v[k]!; d[q] = (q - r) * (q - r) + f[r]!; }
}

function trasforma(g: Float64Array, w: number, h: number): void {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]!; riga(f, d, v, z, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]!; }
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) f[x] = g[o + x]!; riga(f, d, v, z, w); for (let x = 0; x < w; x++) g[o + x] = d[x]!; }
}

export function campoDistanza(m: Maschera): Float32Array {
  const n = m.dati.length, fuori = new Float64Array(n), dentro = new Float64Array(n), s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = m.dati[i]! / 255;
    if (a >= 1) { fuori[i] = 0; dentro[i] = INF; } else if (a <= 0) { fuori[i] = INF; dentro[i] = 0; } else { const d = 0.5 - a; fuori[i] = d > 0 ? d * d : 0; dentro[i] = d < 0 ? d * d : 0; }
  }
  trasforma(fuori, m.w, m.h); trasforma(dentro, m.w, m.h);
  for (let i = 0; i < n; i++) s[i] = Math.sqrt(Math.min(fuori[i]!, 1e10)) - Math.sqrt(Math.min(dentro[i]!, 1e10));
  return s;
}

/** Allarga (px > 0) o stringe (px < 0) la sagoma. */
export function dilata(m: Maschera, px: number): Maschera {
  if (!px) return m;
  const s = campoDistanza(m), f = new Uint8Array(s.length);
  for (let i = 0; i < f.length; i++) f[i] = Math.max(0, Math.min(255, Math.round((px - s[i]! + 0.5) * 255)));
  return { w: m.w, h: m.h, dati: f };
}
