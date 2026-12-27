// Maschere raster a 8 bit: la selezione di un soggetto, con bordi sfumati. Ogni modifica crea una maschera nuova,
// così la cronologia può tenere le versioni precedenti senza copiare la fotografia.
import type { Punto, Rett } from '../nucleo/tipi.ts';

export interface Maschera { w: number; h: number; dati: Uint8Array }

/** Lato lungo delle maschere: abbastanza per un profilo netto, abbastanza poco per il telefono. */
export const LATO_MASCHERA = 1536;

export function misuraMaschera(w: number, h: number, lato = LATO_MASCHERA): { w: number; h: number } {
  const k = Math.min(1, lato / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

export const vuota = (w: number, h: number): Maschera => ({ w, h, dati: new Uint8Array(w * h) });
export const copia = (m: Maschera): Maschera => ({ w: m.w, h: m.h, dati: m.dati.slice() });

// ── Compressione ────────────────────────────────────────────────────────────────────────────────────────────
// Intestazione «LFM1», larghezza e altezza a 16 bit, poi tratti: 0 = vuoti, 1 = pieni, 2 = valori scritti uno per uno.

export function comprimi(m: Maschera): Uint8Array {
  const { dati } = m, n = dati.length;
  let b = new Uint8Array(1024 + (n >> 5)), p = 0;
  const spazio = (k: number): void => { if (p + k > b.length) { const c = new Uint8Array(Math.max(b.length * 2, p + k)); c.set(b); b = c; } };
  const numero = (v: number): void => { spazio(5); while (v > 127) { b[p++] = (v & 127) | 128; v >>>= 7; } b[p++] = v; };
  b.set([76, 70, 77, 49, m.w & 255, m.w >> 8, m.h & 255, m.h >> 8]); p = 8;
  let i = 0;
  while (i < n) {
    const v = dati[i]!;
    let j = i + 1;
    if (v === 0 || v === 255) {
      while (j < n && dati[j] === v) j++;
      spazio(1); b[p++] = v ? 1 : 0; numero(j - i);
    } else {
      while (j < n && dati[j] !== 0 && dati[j] !== 255) j++;
      spazio(1); b[p++] = 2; numero(j - i); spazio(j - i); b.set(dati.subarray(i, j), p); p += j - i;
    }
    i = j;
  }
  return b.slice(0, p);
}

export function espandi(b: Uint8Array): Maschera {
  if (b[0] !== 76 || b[1] !== 70 || b[2] !== 77 || b[3] !== 49) throw new Error('Maschera non riconosciuta');
  const w = b[4]! | (b[5]! << 8), h = b[6]! | (b[7]! << 8), dati = new Uint8Array(w * h);
  let p = 8, i = 0;
  while (p < b.length && i < dati.length) {
    const t = b[p++]!;
    let l = 0, s = 0, x: number;
    do { x = b[p++] ?? 0; l |= (x & 127) << s; s += 7; } while (x & 128);
    l = Math.min(l, dati.length - i);
    if (t === 1) dati.fill(255, i, i + l);
    else if (t === 2) { dati.set(b.subarray(p, p + l), i); p += l; }
    i += l;
  }
  return { w, h, dati };
}

// ── Pennello e poligoni ─────────────────────────────────────────────────────────────────────────────────────

export interface PuntoPennello extends Punto { r: number }

/** Passata di pennello tra due punti. Modifica la maschera sul posto; restituisce il riquadro toccato. */
export function passata(m: Maschera, a: PuntoPennello, b: PuntoPennello, durezza: number, aggiungi: boolean): Rett {
  const { w, h, dati } = m, rm = Math.max(a.r, b.r) + 1.5;
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - rm)), x1 = Math.min(w - 1, Math.ceil(Math.max(a.x, b.x) + rm));
  const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - rm)), y1 = Math.min(h - 1, Math.ceil(Math.max(a.y, b.y) + rm));
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = l2 ? Math.max(0, Math.min(1, ((x + 0.5 - a.x) * dx + (y + 0.5 - a.y) * dy) / l2)) : 0;
      const r = a.r + (b.r - a.r) * t, ex = x + 0.5 - a.x - t * dx, ey = y + 0.5 - a.y - t * dy, d = Math.sqrt(ex * ex + ey * ey);
      if (d > r + 1) continue;
      const orlo = Math.max(1, r * (1 - durezza)), v = Math.max(0, Math.min(1, (r + 0.5 - d) / orlo)), c = Math.round(v * 255), i = y * w + x;
      if (aggiungi) { if (c > dati[i]!) dati[i] = c; } else if (255 - c < dati[i]!) dati[i] = 255 - c;
    }
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Riempie un poligono (anche intrecciato) con bordi morbidi. */
export function riempiPoligono(m: Maschera, punti: readonly Punto[], aggiungi: boolean, pariDispari = false): void {
  if (punti.length < 3) return;
  const { w, h, dati } = m, SUB = 4, riga = new Float32Array(w + 2);
  let y0 = Infinity, y1 = -Infinity;
  for (const p of punti) { if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  const da = Math.max(0, Math.floor(y0)), a = Math.min(h - 1, Math.ceil(y1)), n = punti.length;
  const incroci: { x: number; s: number }[] = [];
  for (let y = da; y <= a; y++) {
    riga.fill(0);
    for (let k = 0; k < SUB; k++) {
      const sy = y + (k + 0.5) / SUB;
      incroci.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const p = punti[j]!, q = punti[i]!;
        if ((p.y <= sy && q.y > sy) || (q.y <= sy && p.y > sy)) incroci.push({ x: p.x + ((sy - p.y) / (q.y - p.y)) * (q.x - p.x), s: q.y > p.y ? 1 : -1 });
      }
      incroci.sort((u, v) => u.x - v.x);
      let giro = 0;
      for (let i = 0; i + 1 < incroci.length; i++) {
        giro += pariDispari ? 1 : incroci[i]!.s;
        if (pariDispari ? giro % 2 === 0 : giro === 0) continue;
        const x0 = Math.max(0, Math.min(w, incroci[i]!.x)), x1 = Math.max(0, Math.min(w, incroci[i + 1]!.x));
        if (x1 <= x0) continue;
        const i0 = Math.floor(x0), i1 = Math.floor(x1);
        if (i0 === i1) { riga[i0]! += x1 - x0; continue; }
        riga[i0]! += i0 + 1 - x0;
        for (let x = i0 + 1; x < i1; x++) riga[x]! += 1;
        riga[i1]! += x1 - i1;
      }
    }
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const c = riga[x]!;
      if (c <= 0) continue;
      const v = Math.min(255, Math.round((c / SUB) * 255));
      if (aggiungi) { if (v > dati[i]!) dati[i] = v; } else if (255 - v < dati[i]!) dati[i] = 255 - v;
    }
  }
}

// ── Operazioni tra maschere ─────────────────────────────────────────────────────────────────────────────────

export type Unione = 'sostituisci' | 'aggiungi' | 'togli' | 'incrocia';

export function componi(base: Maschera, altra: Maschera, come: Unione): Maschera {
  if (come === 'sostituisci' || base.w !== altra.w || base.h !== altra.h) return come === 'togli' ? copia(base) : copia(altra);
  const f = new Uint8Array(base.dati.length), a = base.dati, b = altra.dati;
  for (let i = 0; i < f.length; i++) f[i] = come === 'aggiungi' ? Math.max(a[i]!, b[i]!) : come === 'togli' ? Math.min(a[i]!, 255 - b[i]!) : Math.min(a[i]!, b[i]!);
  return { w: base.w, h: base.h, dati: f };
}

export function inverti(m: Maschera): Maschera {
  const f = new Uint8Array(m.dati.length);
  for (let i = 0; i < f.length; i++) f[i] = 255 - m.dati[i]!;
  return { w: m.w, h: m.h, dati: f };
}

/** Riduce o ingrandisce la maschera alle misure date (bilineare). */
export function ridimensiona(m: Maschera, w: number, h: number): Maschera {
  if (m.w === w && m.h === h) return m;
  const f = new Uint8Array(w * h), kx = m.w / w, ky = m.h / h;
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, Math.min(m.h - 1, (y + 0.5) * ky - 0.5)), y0 = Math.floor(sy), y1 = Math.min(m.h - 1, y0 + 1), v = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, Math.min(m.w - 1, (x + 0.5) * kx - 0.5)), x0 = Math.floor(sx), x1 = Math.min(m.w - 1, x0 + 1), u = sx - x0;
      f[y * w + x] = (m.dati[y0 * m.w + x0]! * (1 - u) + m.dati[y0 * m.w + x1]! * u) * (1 - v) + (m.dati[y1 * m.w + x0]! * (1 - u) + m.dati[y1 * m.w + x1]! * u) * v;
    }
  }
  return { w, h, dati: f };
}

/** Sfocatura a scatola ripetuta tre volte: molto vicina a una gaussiana, costo indipendente dal raggio. */
export function sfocaCampo(d: Float32Array, w: number, h: number, raggio: number): Float32Array {
  const r = Math.max(0, Math.round(raggio));
  if (!r) return d;
  let a = d.slice(), b = new Float32Array(d.length);
  const k = 1 / (2 * r + 1);
  for (let giro = 0; giro < 3; giro++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let s = a[o]! * (r + 1);
      for (let x = 1; x <= r; x++) s += a[o + Math.min(w - 1, x)]!;
      for (let x = 0; x < w; x++) { b[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)]! - a[o + Math.max(0, x - r)]!; }
    }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) {
      let s = a[x]! * (r + 1);
      for (let y = 1; y <= r; y++) s += a[Math.min(h - 1, y) * w + x]!;
      for (let y = 0; y < h; y++) { b[y * w + x] = s * k; s += a[Math.min(h - 1, y + r + 1) * w + x]! - a[Math.max(0, y - r) * w + x]!; }
    }
    [a, b] = [b, a];
  }
  return a;
}

export function sfuma(m: Maschera, raggio: number): Maschera {
  const c = sfocaCampo(Float32Array.from(m.dati), m.w, m.h, raggio), f = new Uint8Array(c.length);
  for (let i = 0; i < f.length; i++) f[i] = Math.round(c[i]!);
  return { w: m.w, h: m.h, dati: f };
}

/** Toglie i dentini: sfoca e riporta il bordo netto. */
export function leviga(m: Maschera, raggio: number): Maschera {
  const c = sfocaCampo(Float32Array.from(m.dati), m.w, m.h, raggio), f = new Uint8Array(c.length), orlo = 255 / Math.max(2, raggio * 1.6);
  for (let i = 0; i < f.length; i++) f[i] = Math.max(0, Math.min(255, Math.round(((c[i]! - 127.5) / orlo) * 127.5 + 127.5)));
  return { w: m.w, h: m.h, dati: f };
}

// ── Isole e buchi ───────────────────────────────────────────────────────────────────────────────────────────

/** Etichetta le zone connesse (4 vicini) dove «dentro» è vero. */
export function zone(w: number, h: number, dentro: (i: number) => boolean): { segni: Int32Array; aree: number[]; toccaBordo: boolean[] } {
  const segni = new Int32Array(w * h).fill(-1), aree: number[] = [], toccaBordo: boolean[] = [], pila: number[] = [];
  for (let s = 0; s < segni.length; s++) {
    if (segni[s] !== -1 || !dentro(s)) continue;
    const id = aree.length;
    let n = 0, bordo = false;
    segni[s] = id; pila.push(s);
    while (pila.length) {
      const i = pila.pop()!, x = i % w, y = (i - x) / w;
      n++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) bordo = true;
      if (x > 0 && segni[i - 1] === -1 && dentro(i - 1)) { segni[i - 1] = id; pila.push(i - 1); }
      if (x < w - 1 && segni[i + 1] === -1 && dentro(i + 1)) { segni[i + 1] = id; pila.push(i + 1); }
      if (y > 0 && segni[i - w] === -1 && dentro(i - w)) { segni[i - w] = id; pila.push(i - w); }
      if (y < h - 1 && segni[i + w] === -1 && dentro(i + w)) { segni[i + w] = id; pila.push(i + w); }
    }
    aree.push(n); toccaBordo.push(bordo);
  }
  return { segni, aree, toccaBordo };
}

/** Tiene le zone più grandi di «minimo» (frazione della più grande). */
export function togliIsole(m: Maschera, minimo = 0.05): Maschera {
  const z = zone(m.w, m.h, (i) => m.dati[i]! > 24), max = Math.max(0, ...z.aree), f = m.dati.slice();
  for (let i = 0; i < f.length; i++) if (z.segni[i]! >= 0 ? z.aree[z.segni[i]!]! < max * minimo : f[i]! > 0) f[i] = 0;
  return { w: m.w, h: m.h, dati: f };
}

/** Chiude i buchi interni più piccoli di «massimo» (frazione dell'immagine). */
export function riempiBuchi(m: Maschera, massimo = 1): Maschera {
  const z = zone(m.w, m.h, (i) => m.dati[i]! < 128), f = m.dati.slice(), lim = massimo * f.length;
  for (let i = 0; i < f.length; i++) { const s = z.segni[i]!; if (s >= 0 && !z.toccaBordo[s] && z.aree[s]! <= lim) f[i] = 255; }
  // i pixel di mezzo tono rimasti intorno al buco chiuso
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) { const i = y * m.w + x; if (f[i]! >= 128 && f[i]! < 255 && f[i - 1]! === 255 && f[i + 1]! === 255 && f[i - m.w]! === 255 && f[i + m.w]! === 255) f[i] = 255; }
  return { w: m.w, h: m.h, dati: f };
}

/** Riquadro della sagoma, normalizzato, e quota di foto coperta. Null se la maschera è vuota. */
export function riquadroMaschera(m: Maschera): { riquadro: Rett; quota: number } | null {
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1, n = 0;
  for (let y = 0, i = 0; y < m.h; y++) for (let x = 0; x < m.w; x++, i++) if (m.dati[i]! > 127) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { riquadro: { x: x0 / m.w, y: y0 / m.h, w: (x1 - x0 + 1) / m.w, h: (y1 - y0 + 1) / m.h }, quota: n / m.dati.length };
}
