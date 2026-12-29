// I colori che contano in una foto. Li usano l'assistente, le moodboard e ogni scelta di colore dell'editor.
export interface PixelTinte { w: number; h: number; dati: Uint8ClampedArray | Uint8Array }
/** Pochi, diversi tra loro, dal più presente. */
export function colori(px: PixelTinte, quanti = 5): string[] {
  const m = new Map<number, [number, number, number, number]>(), passo = Math.max(1, Math.floor(Math.sqrt((px.w * px.h) / 20000)));
  for (let y = 0; y < px.h; y += passo) for (let x = 0; x < px.w; x += passo) { const i = (y * px.w + x) * 4, r = px.dati[i]!, g = px.dati[i + 1]!, b = px.dati[i + 2]!, k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4), v = m.get(k); if (v) { v[0] += r; v[1] += g; v[2] += b; v[3]++; } else m.set(k, [r, g, b, 1]); }
  const c = [...m.values()].map(([r, g, b, n]) => { const q = [r / n, g / n, b / n] as const, max = Math.max(...q), min = Math.min(...q); return { q, voto: Math.sqrt(n) * (0.35 + (max - min) / 255 + (max > 225 && max - min < 22 ? -0.1 : 0)) }; }).sort((a, b) => b.voto - a.voto), scelti: (readonly [number, number, number])[] = [];
  for (const soglia of [70, 48, 30]) for (const { q } of c) { if (scelti.length >= quanti) break; if (scelti.every((s) => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) > soglia)) scelti.push(q); }
  return scelti.map((q) => `#${q.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`);
}
