// Le linee dentro un soggetto: pieghe, occhi, bordi netti della foto, ripuliti e messi in fila perché una mano li possa ripassare.
import { ammorbidisci, lunghezza } from '../nucleo/geometria.ts';
import type { Punto } from '../nucleo/tipi.ts';

/** Bordi netti in una foto in grigio, solo dove «dentro» è vero. Punti da 0 a 1, dalla linea più importante in giù. */
export function lineeInterne(g: Uint8Array | Float32Array, dentro: Uint8Array, w: number, h: number, quante: number): Punto[][] {
  const n = w * h, s = Float32Array.from(g), t = new Float32Array(n), m = new Float32Array(n), verso = new Uint8Array(n);
  // Una leggera sfocatura: la grana e il pelo non sono pieghe
  for (let giro = 0; giro < 3; giro++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (s[i - (x > 0 ? 1 : 0)]! + 2 * s[i]! + s[i + (x < w - 1 ? 1 : 0)]!) / 4; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; s[i] = (t[i - (y > 0 ? w : 0)]! + 2 * t[i]! + t[i + (y < h - 1 ? w : 0)]!) / 4; } }
  const forti: number[] = []; let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!dentro[i]) continue; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; const e = s[i - w + 1]! - s[i + w - 1]!, f = s[i + w + 1]! - s[i - w - 1]!, gx = e + f + 2 * (s[i + 1]! - s[i - 1]!), gy = f - e + 2 * (s[i + w]! - s[i - w]!); m[i] = Math.hypot(gx, gy); const a = ((Math.atan2(gy, gx) * 4) / Math.PI + 8.5) & 3; verso[i] = a; if (!(i % 7)) forti.push(m[i]!); }
  if (forti.length < 20) return []; forti.sort((a, b) => a - b); const alto = Math.max(34, forti[Math.floor(forti.length * (0.97 - 0.12 * (quante / 100)))]!), basso = alto * 0.42, lato = Math.max(x1 - x0, y1 - y0, 1), D = [1, w + 1, w, w - 1], cima = new Uint8Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x, d = D[verso[i]!]!; if (m[i]! >= basso && m[i]! >= m[i - d]! && m[i]! > m[i + d]!) cima[i] = 1; }
  const vicini = [1, w + 1, w, w - 1, -1, -w - 1, -w, -w + 1], linee: { p: Punto[]; forza: number }[] = [];
  const segui = (i: number, prima: number): number[] => { const l: number[] = []; for (;;) { let b = -1, bv = -Infinity; for (let k = 0; k < 8; k++) { const j = i + vicini[k]!; if (!cima[j]) continue; const giro = prima < 0 ? 0 : Math.min((k - prima + 8) & 7, (prima - k + 8) & 7); if (giro > 2) continue; const v = m[j]! - giro * alto * 0.5; if (v > bv) { bv = v; b = k; } } if (b < 0) return l; prima = b; i += vicini[b]!; cima[i] = 0; l.push(i); if (l.length > 4000) return l; } };
  for (let i = w + 1; i < n - w - 1; i++) {
    if (!cima[i] || m[i]! < alto) continue; cima[i] = 0; const a = segui(i, -1), b = segui(i, a.length ? (vicini.indexOf(i - a[0]!) + 8) % 8 : -1), tutti = [...b.reverse(), i, ...a]; if (tutti.length < Math.max(8, lato * 0.055)) continue;
    let forza = 0; for (const j of tutti) forza += m[j]!; linee.push({ p: tutti.map((j) => ({ x: j % w, y: Math.floor(j / w) })), forza });
  }
  linee.sort((a, b) => b.forza - a.forza); return linee.slice(0, Math.round(2 + quante * 0.34)).map(({ p }) => { const q = ammorbidisci(p, 4), passo = Math.max(1, Math.round(q.length / Math.max(4, lunghezza(q) / 7))); return q.filter((_, i) => i % passo === 0 || i === q.length - 1).map((c) => ({ x: (c.x + 0.5) / w, y: (c.y + 0.5) / h })); });
}
