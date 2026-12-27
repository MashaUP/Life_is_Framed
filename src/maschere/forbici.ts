// Lazo magnetico: tra due punti trova la strada che segue meglio i bordi della foto (forbici intelligenti di Mortensen e Barrett).
import type { Punto } from '../nucleo/tipi.ts';
import type { Pixel } from './guidata.ts';

export interface CampoBordi { w: number; h: number; costo: Uint8Array }

/** Costo di passaggio per ogni pixel: basso sui bordi netti. */
export function campoBordi(p: Pixel): CampoBordi {
  const { w, h } = p, n = w * h, l = new Float32Array(n), g = new Float32Array(n), costo = new Uint8Array(n).fill(100);
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < n; i++) l[i] = p.dati[i * 4 + c]!;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = l[i - w + 1]! + 2 * l[i + 1]! + l[i + w + 1]! - l[i - w - 1]! - 2 * l[i - 1]! - l[i + w - 1]!;
        const gy = l[i + w - 1]! + 2 * l[i + w]! + l[i + w + 1]! - l[i - w - 1]! - 2 * l[i - w]! - l[i - w + 1]!;
        const m = Math.sqrt(gx * gx + gy * gy);
        if (m > g[i]!) g[i] = m;
      }
    }
  }
  // Il riferimento è un bordo forte ma non il più forte in assoluto, così una scritta bianca non oscura tutto il resto.
  const campione: number[] = [];
  for (let i = 0; i < n; i += 7) campione.push(g[i]!);
  campione.sort((a, b) => a - b);
  const alto = Math.max(40, campione[Math.floor(campione.length * 0.96)] ?? 255);
  for (let i = 0; i < n; i++) costo[i] = Math.round(4 + 96 * (1 - Math.min(1, g[i]! / alto)) ** 1.6);
  return { w, h, costo };
}

export interface Ragnatela { x0: number; y0: number; w: number; h: number; padre: Int32Array; da: number }

/** Strade migliori da un punto verso tutti quelli vicini (Dijkstra con secchi). */
export function ragnatela(c: CampoBordi, da: Punto, raggio: number): Ragnatela {
  const x0 = Math.max(0, Math.floor(da.x - raggio)), y0 = Math.max(0, Math.floor(da.y - raggio)), x1 = Math.min(c.w, Math.ceil(da.x + raggio) + 1), y1 = Math.min(c.h, Math.ceil(da.y + raggio) + 1);
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0), n = w * h, padre = new Int32Array(n).fill(-1), dist = new Int32Array(n).fill(0x7fffffff), fatto = new Uint8Array(n);
  const sx = Math.max(0, Math.min(w - 1, Math.round(da.x) - x0)), sy = Math.max(0, Math.min(h - 1, Math.round(da.y) - y0)), s = sy * w + sx;
  const MAX = 160, secchi: number[][] = Array.from({ length: MAX }, () => []);
  dist[s] = 0; secchi[0]!.push(s);
  let restano = 1, d = 0;
  while (restano > 0) {
    const q = secchi[d % MAX]!;
    if (!q.length) { d++; continue; }
    const i = q.pop()!;
    restano--;
    if (fatto[i] || dist[i] !== d) continue;
    fatto[i] = 1;
    const x = i % w, y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
        const j = i + dy * w + dx;
        if (fatto[j]) continue;
        const k = c.costo[(y + dy + y0) * c.w + x + dx + x0]!, nd = d + (dx && dy ? Math.round(k * 1.414) : k);
        if (nd < dist[j]!) { dist[j] = nd; padre[j] = i; secchi[nd % MAX]!.push(j); restano++; }
      }
    }
  }
  return { x0, y0, w, h, padre, da: s };
}

/** Strada dal punto di partenza della ragnatela fino a «a». */
export function strada(r: Ragnatela, a: Punto): Punto[] {
  const x = Math.max(0, Math.min(r.w - 1, Math.round(a.x) - r.x0)), y = Math.max(0, Math.min(r.h - 1, Math.round(a.y) - r.y0)), fuori: Punto[] = [];
  let i = y * r.w + x;
  for (let k = 0; k < r.w * r.h && i !== -1; k++) { fuori.push({ x: (i % r.w) + r.x0, y: Math.floor(i / r.w) + r.y0 }); if (i === r.da) break; i = r.padre[i]!; }
  return fuori.reverse();
}
