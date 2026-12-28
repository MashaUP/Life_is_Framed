// Trova i volti in una foto, sul dispositivo. Il metodo (alberi di confronti tra coppie di punti) e i suoi numeri sono di «pico»,
// Nenad Markuš e altri, licenza MIT; il codice è riscritto per l'app. Trova volti dritti o quasi: serve a dipingerli con più cura, non a riconoscere chi è.
export interface Volto { /** Centro e lato del riquadro, nelle misure dell'immagine. */ x: number; y: number; lato: number; forza: number }
export interface Classificatore { profondita: number; alberi: number; prove: Int8Array; foglie: Float32Array; soglie: Float32Array }

export function leggiClassificatore(b: ArrayBuffer): Classificatore {
  const v = new DataView(b), profondita = v.getInt32(8, true), alberi = v.getInt32(12, true), f = 1 << profondita, prove = new Int8Array(alberi * f * 4), foglie = new Float32Array(alberi * f), soglie = new Float32Array(alberi); let p = 16;
  if (profondita < 1 || profondita > 12 || alberi < 1 || b.byteLength < 16 + alberi * ((f - 1) * 4 + f * 4 + 4)) throw new Error('Classificatore dei volti non valido');
  for (let t = 0; t < alberi; t++) { for (let i = 4; i < f * 4; i++) prove[t * f * 4 + i] = v.getInt8(p++); for (let i = 0; i < f; i++, p += 4) foglie[t * f + i] = v.getFloat32(p, true); soglie[t] = v.getFloat32(p, true); p += 4; }
  return { profondita, alberi, prove, foglie, soglie };
}

function prova(k: Classificatore, r: number, c: number, s: number, g: Uint8Array, w: number): number {
  const { profondita: d, alberi, prove, foglie, soglie } = k, f = 1 << d; let o = 0, base = 0; r *= 256; c *= 256;
  for (let t = 0; t < alberi; t++) {
    let i = 1; for (let j = 0; j < d; j++) { const q = base + 4 * i; i = 2 * i + (g[((r + prove[q]! * s) >> 8) * w + ((c + prove[q + 1]! * s) >> 8)]! <= g[((r + prove[q + 2]! * s) >> 8) * w + ((c + prove[q + 3]! * s) >> 8)]! ? 1 : 0); }
    o += foglie[f * t + i - f]!; if (o <= soglie[t]!) return -1; base += 4 * f;
  }
  return o - soglie[alberi - 1]!;
}

/** I volti dritti o quasi. Girare l'immagine per cercare quelli piegati, alla prova, portava più abbagli che volti. */
export function trovaVolti(g: Uint8Array, w: number, h: number, k: Classificatore, minimo = Math.max(22, Math.min(w, h) * 0.045), soglia = 5): Volto[] { return raccogli(cerca(g, w, h, k, minimo), soglia); }
function cerca(g: Uint8Array, w: number, h: number, k: Classificatore, minimo: number): Volto[] {
  const l: Volto[] = [];
  for (let s = Math.round(minimo); s <= Math.min(w, h); s = Math.max(s + 1, Math.round(s * 1.1))) { const passo = Math.max(1, Math.floor(s * 0.1)), m = Math.floor(s / 2 + 1); for (let r = m; r <= h - m; r += passo) for (let c = m; c <= w - m; c += passo) { const q = prova(k, r, c, s, g, w); if (q > 0) l.push({ x: c, y: r, lato: s, forza: q }); } }
  return l;
}
function raccogli(l: Volto[], soglia: number): Volto[] {
  // Lo stesso volto risponde tante volte: si tiene la media di chi si sovrappone, e quante risposte ha avuto è la sua forza
  l.sort((a, b) => b.forza - a.forza); const via = new Uint8Array(l.length), fuori: Volto[] = [];
  const comune = (a: Volto, b: Volto): number => { const y = Math.max(0, Math.min(a.y + a.lato / 2, b.y + b.lato / 2) - Math.max(a.y - a.lato / 2, b.y - b.lato / 2)), x = Math.max(0, Math.min(a.x + a.lato / 2, b.x + b.lato / 2) - Math.max(a.x - a.lato / 2, b.x - b.lato / 2)); return (x * y) / (a.lato ** 2 + b.lato ** 2 - x * y); };
  for (let i = 0; i < l.length; i++) { if (via[i]) continue; let x = 0, y = 0, lato = 0, forza = 0, n = 0; for (let j = i; j < l.length; j++) if (comune(l[i]!, l[j]!) > 0.2) { via[j] = 1; x += l[j]!.x; y += l[j]!.y; lato += l[j]!.lato; forza += l[j]!.forza; n++; } if (forza > soglia) fuori.push({ x: x / n, y: y / n, lato: lato / n, forza }); }
  return fuori.sort((a, b) => b.forza - a.forza);
}
