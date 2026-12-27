// Raddrizzare: quattro angoli segnati sulla foto diventano i quattro angoli di un rettangolo. Serve per quadri, cartelli, pagine e finestre presi di sbieco.
// I punti sono in frazioni della foto, da 0 a 1, nell'ordine: alto a sinistra, alto a destra, basso a destra, basso a sinistra.
import type { Maschera } from '../maschere/maschera.ts';
import type { Punto } from '../nucleo/tipi.ts';

export type Angoli = readonly [Punto, Punto, Punto, Punto];
export const INTERA: Angoli = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
/** Trasformazione proiettiva: nove numeri per righe. */
export type Proiezione = readonly [number, number, number, number, number, number, number, number, number];

export function applicaP(m: Proiezione, x: number, y: number): Punto { const w = m[6] * x + m[7] * y + m[8]; return { x: (m[0] * x + m[1] * y + m[2]) / w, y: (m[3] * x + m[4] * y + m[5]) / w }; }
export const perP = (a: Proiezione, b: Proiezione): Proiezione => { const r: number[] = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3]! * b[j]! + a[i * 3 + 1]! * b[j + 3]! + a[i * 3 + 2]! * b[j + 6]!); return r as unknown as Proiezione; };
export function inversaP(m: Proiezione): Proiezione { const [a, b, c, d, e, f, g, h, i] = m; return [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]; } // a meno di un fattore, che nella divisione sparisce

/** Porta il quadrato da 0 a 1 sui quattro angoli dati. */
export function versoAngoli([p0, p1, p2, p3]: Angoli): Proiezione {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, sx = p0.x - p1.x + p2.x - p3.x, dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, sy = p0.y - p1.y + p2.y - p3.y, den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x, p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y, g, h, 1];
}

/** Vero se i quattro angoli formano una figura senza rientranze, girata nel verso giusto e non troppo stretta. */
export function vaBene(q: Angoli): boolean { for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!, c = q[(i + 2) % 4]!; if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0.0025) return false; } return true; }

/** Quanto diventa grande: i lati opposti fanno media. «stira» allarga o stringe, da -1 a 1. */
export function misuraDritta(q: Angoli, w: number, h: number, stira = 0, massimo = 16e6): { w: number; h: number } {
  const l = (a: Punto, b: Punto): number => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h), k = 2 ** stira; let W = ((l(q[0], q[1]) + l(q[3], q[2])) / 2) * Math.sqrt(k), H = ((l(q[1], q[2]) + l(q[0], q[3])) / 2) / Math.sqrt(k); const z = Math.min(1, Math.sqrt(massimo / (W * H))); W *= z; H *= z;
  return { w: Math.max(8, Math.round(W)), h: Math.max(8, Math.round(H)) };
}

/** Ridisegna i pixel: per ogni punto nuovo si va a vedere da dove viene in quella di prima, sfumando tra i quattro vicini. */
export function raddrizza(px: Uint8ClampedArray, w: number, h: number, m: Proiezione, W: number, H: number): Uint8ClampedArray<ArrayBuffer> {
  const r = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, o = 0; y < H; y++) {
    const v = (y + 0.5) / H; let nx = m[0] * (0.5 / W) + m[1] * v + m[2], ny = m[3] * (0.5 / W) + m[4] * v + m[5], nw = m[6] * (0.5 / W) + m[7] * v + m[8]; const dx = m[0] / W, dy = m[3] / W, dw = m[6] / W;
    for (let x = 0; x < W; x++, o += 4, nx += dx, ny += dy, nw += dw) {
      const sx = (nx / nw) * w - 0.5, sy = (ny / nw) * h - 0.5, x0 = Math.max(0, Math.min(w - 1, Math.floor(sx))), y0 = Math.max(0, Math.min(h - 1, Math.floor(sy))), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = Math.max(0, Math.min(1, sx - x0)), fy = Math.max(0, Math.min(1, sy - y0));
      const a = (y0 * w + x0) * 4, b = (y0 * w + x1) * 4, c = (y1 * w + x0) * 4, d = (y1 * w + x1) * 4, pa = (1 - fx) * (1 - fy), pb = fx * (1 - fy), pc = (1 - fx) * fy, pd = fx * fy;
      r[o] = px[a]! * pa + px[b]! * pb + px[c]! * pc + px[d]! * pd; r[o + 1] = px[a + 1]! * pa + px[b + 1]! * pb + px[c + 1]! * pc + px[d + 1]! * pd; r[o + 2] = px[a + 2]! * pa + px[b + 2]! * pb + px[c + 2]! * pc + px[d + 2]! * pd; r[o + 3] = px[a + 3]! * pa + px[b + 3]! * pb + px[c + 3]! * pc + px[d + 3]! * pd;
    }
  }
  return r;
}
/** Lo stesso per una maschera. Ciò che nella foto di prima non c'era resta vuoto. */
export function raddrizzaMaschera(s: Maschera, m: Proiezione, W: number, H: number): Maschera {
  const dati = new Uint8Array(W * H), leggi = (x: number, y: number): number => (x < 0 || y < 0 || x >= s.w || y >= s.h ? 0 : s.dati[y * s.w + x]!);
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) { const p = applicaP(m, (x + 0.5) / W, (y + 0.5) / H), sx = p.x * s.w - 0.5, sy = p.y * s.h - 0.5, x0 = Math.floor(sx), y0 = Math.floor(sy); if (x0 < -1 || y0 < -1 || x0 >= s.w || y0 >= s.h) continue; const fx = sx - x0, fy = sy - y0; dati[o] = (leggi(x0, y0) * (1 - fx) + leggi(x0 + 1, y0) * fx) * (1 - fy) + (leggi(x0, y0 + 1) * (1 - fx) + leggi(x0 + 1, y0 + 1) * fx) * fy; }
  return { w: W, h: H, dati };
}
