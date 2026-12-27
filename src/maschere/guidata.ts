// Ritaglio guidato: la persona indica più o meno il soggetto (un riquadro o due pennellate) e l'algoritmo trova il bordo.
// È GrabCut (Rother, Kolmogorov, Blake 2004): statistica dei colori più taglio minimo. Nessuna AI, nessun dato fuori dal dispositivo.
import { casuale } from '../nucleo/rumore.ts';
import type { Rett } from '../nucleo/tipi.ts';
import { ridimensiona, sfocaCampo, type Maschera } from './maschera.ts';
import { tagliaGriglia } from './taglio.ts';

export interface Pixel { w: number; h: number; dati: Uint8ClampedArray | Uint8Array }

/** Riduce un'immagine RGBA facendo la media dei pixel. */
export function riduci(p: Pixel, lato: number): Pixel {
  const k = Math.min(1, lato / Math.max(p.w, p.h));
  if (k === 1) return p;
  const w = Math.max(1, Math.round(p.w * k)), h = Math.max(1, Math.round(p.h * k)), f = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * p.h) / h), y1 = Math.max(y0 + 1, Math.floor(((y + 1) * p.h) / h));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * p.w) / w), x1 = Math.max(x0 + 1, Math.floor(((x + 1) * p.w) / w));
      let r = 0, g = 0, b = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * p.w + xx) * 4; r += p.dati[i]!; g += p.dati[i + 1]!; b += p.dati[i + 2]!; n++; }
      const o = (y * w + x) * 4;
      f[o] = r / n; f[o + 1] = g / n; f[o + 2] = b / n; f[o + 3] = 255;
    }
  }
  return { w, h, dati: f };
}

const K = 5;

/** Miscela di gaussiane sui colori: impara che aspetto hanno soggetto e sfondo. */
class Miscela {
  peso = new Float64Array(K);
  media = new Float64Array(K * 3);
  inv = new Float64Array(K * 9);
  det = new Float64Array(K);
  quale: Uint8Array;
  constructor(n: number) { this.quale = new Uint8Array(n); }

  impara(p: Pixel, usa: (i: number) => boolean): void {
    const s = new Float64Array(K * 3), q = new Float64Array(K * 9), n = new Float64Array(K);
    let tot = 0;
    for (let i = 0; i < p.w * p.h; i++) {
      if (!usa(i)) continue;
      const k = this.quale[i]!, r = p.dati[i * 4]!, g = p.dati[i * 4 + 1]!, b = p.dati[i * 4 + 2]!, c = [r, g, b];
      n[k]!++; tot++;
      for (let a = 0; a < 3; a++) { s[k * 3 + a]! += c[a]!; for (let e = 0; e < 3; e++) q[k * 9 + a * 3 + e]! += c[a]! * c[e]!; }
    }
    for (let k = 0; k < K; k++) {
      const nk = n[k]!;
      this.peso[k] = tot ? nk / tot : 0;
      if (nk < 1) { this.peso[k] = 0; continue; }
      const m = [s[k * 3]! / nk, s[k * 3 + 1]! / nk, s[k * 3 + 2]! / nk], c = new Float64Array(9);
      for (let a = 0; a < 3; a++) { this.media[k * 3 + a] = m[a]!; for (let e = 0; e < 3; e++) c[a * 3 + e] = q[k * 9 + a * 3 + e]! / nk - m[a]! * m[e]! + (a === e ? 1.5 : 0); }
      const [a, b, d, , e, f, , , g] = c as unknown as [number, number, number, number, number, number, number, number, number];
      const det = a * (e * g - f * f) - b * (b * g - f * d) + d * (b * f - e * d);
      this.det[k] = Math.max(det, 1e-6);
      const z = 1 / this.det[k]!;
      this.inv.set([(e * g - f * f) * z, (d * f - b * g) * z, (b * f - d * e) * z, (d * f - b * g) * z, (a * g - d * d) * z, (b * d - a * f) * z, (b * f - d * e) * z, (b * d - a * f) * z, (a * e - b * b) * z], k * 9);
    }
  }

  densita(k: number, r: number, g: number, b: number): number {
    if (!this.peso[k]) return 0;
    const x = r - this.media[k * 3]!, y = g - this.media[k * 3 + 1]!, z = b - this.media[k * 3 + 2]!, v = this.inv, o = k * 9;
    const m = x * (x * v[o]! + y * v[o + 1]! + z * v[o + 2]!) + y * (x * v[o + 3]! + y * v[o + 4]! + z * v[o + 5]!) + z * (x * v[o + 6]! + y * v[o + 7]! + z * v[o + 8]!);
    return (this.peso[k]! / Math.sqrt(this.det[k]!)) * Math.exp(-0.5 * m);
  }

  assegna(p: Pixel, usa: (i: number) => boolean): void {
    for (let i = 0; i < p.w * p.h; i++) {
      if (!usa(i)) continue;
      const r = p.dati[i * 4]!, g = p.dati[i * 4 + 1]!, b = p.dati[i * 4 + 2]!;
      let dove = 0, max = -1;
      for (let k = 0; k < K; k++) { const d = this.densita(k, r, g, b); if (d > max) { max = d; dove = k; } }
      this.quale[i] = dove;
    }
  }

  /** Costo di un colore: basso se somiglia a questa miscela. */
  costo(r: number, g: number, b: number): number {
    let s = 0;
    for (let k = 0; k < K; k++) s += this.densita(k, r, g, b);
    return -Math.log(Math.max(s, 1e-14));
  }

  /** Prima divisione dei colori in gruppi (k-means). */
  avvia(p: Pixel, usa: (i: number) => boolean, seme: number): void {
    const scelti: number[] = [], r = casuale(seme);
    for (let i = 0; i < p.w * p.h; i++) if (usa(i)) scelti.push(i);
    if (!scelti.length) return;
    const c = new Float64Array(K * 3), colore = (i: number): [number, number, number] => [p.dati[i * 4]!, p.dati[i * 4 + 1]!, p.dati[i * 4 + 2]!];
    const lontano = (i: number, n: number): number => { const [a, b, d] = colore(i); let m = Infinity; for (let k = 0; k < n; k++) m = Math.min(m, (a - c[k * 3]!) ** 2 + (b - c[k * 3 + 1]!) ** 2 + (d - c[k * 3 + 2]!) ** 2); return m; };
    c.set(colore(scelti[Math.floor(r() * scelti.length)]!), 0);
    for (let k = 1; k < K; k++) { // il prossimo centro è il più lontano tra 40 candidati a caso
      let meglio = scelti[0]!, max = -1;
      for (let t = 0; t < 40; t++) { const i = scelti[Math.floor(r() * scelti.length)]!, d = lontano(i, k); if (d > max) { max = d; meglio = i; } }
      c.set(colore(meglio), k * 3);
    }
    for (let giro = 0; giro < 8; giro++) {
      const s = new Float64Array(K * 3), n = new Float64Array(K);
      for (const i of scelti) {
        const [a, b, d] = colore(i);
        let dove = 0, min = Infinity;
        for (let k = 0; k < K; k++) { const q = (a - c[k * 3]!) ** 2 + (b - c[k * 3 + 1]!) ** 2 + (d - c[k * 3 + 2]!) ** 2; if (q < min) { min = q; dove = k; } }
        this.quale[i] = dove; n[dove]!++; s[dove * 3]! += a; s[dove * 3 + 1]! += b; s[dove * 3 + 2]! += d;
      }
      for (let k = 0; k < K; k++) if (n[k]) for (let a = 0; a < 3; a++) c[k * 3 + a] = s[k * 3 + a]! / n[k]!;
    }
  }
}

export interface Indicazioni {
  /** Riquadro normalizzato che contiene il soggetto. Fuori è sicuramente sfondo. */
  riquadro?: Rett | null;
  /** Dove la persona ha detto «questo sì» e «questo no». */
  si?: Maschera | null;
  no?: Maschera | null;
  /** Selezione già fatta, da migliorare. */
  partenza?: Maschera | null;
  giri?: number;
  lato?: number;
}

/** Trova il soggetto. Il risultato ha le stesse proporzioni dell'immagine e bordi già morbidi. */
export function ritagliaGuidato(img: Pixel, o: Indicazioni): Maschera {
  const p = riduci(img, o.lato ?? 440), { w, h } = p, n = w * h, r = o.riquadro ?? null;
  const SFONDO = 0, SOGGETTO = 1, FORSE_SFONDO = 2, FORSE_SOGGETTO = 3, stato = new Uint8Array(n).fill(SFONDO);
  const si = o.si ? ridimensiona(o.si, w, h) : null, no = o.no ? ridimensiona(o.no, w, h) : null, pr = o.partenza ? ridimensiona(o.partenza, w, h) : null;
  const x0 = r ? Math.floor(r.x * w) : 0, y0 = r ? Math.floor(r.y * h) : 0, x1 = r ? Math.ceil((r.x + r.w) * w) : w, y1 = r ? Math.ceil((r.y + r.h) * h) : h;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x < x0 || y < y0 || x >= x1 || y >= y1) stato[i] = SFONDO;
      else stato[i] = pr ? (pr.dati[i]! > 127 ? FORSE_SOGGETTO : FORSE_SFONDO) : r ? FORSE_SOGGETTO : FORSE_SFONDO;
      if (si && si.dati[i]! > 100) stato[i] = SOGGETTO;
      if (no && no.dati[i]! > 100) stato[i] = SFONDO;
    }
  }
  // Senza riquadro e senza selezione di partenza, lo sfondo si impara dai bordi della foto.
  const dentro = (i: number): boolean => (stato[i]! & 1) === 1, fuori = (i: number): boolean => (stato[i]! & 1) === 0;
  let conta = 0;
  for (let i = 0; i < n; i++) if (dentro(i)) conta++;
  if (!conta || conta === n) { const f = new Uint8Array(n).fill(conta ? 255 : 0); return ridimensiona({ w, h, dati: f }, img.w, img.h); }

  // Legami tra pixel vicini: forti nelle zone uniformi, deboli sui bordi.
  const D: readonly (readonly [number, number])[] = [[1, 0], [0, 1], [1, 1], [-1, 1]], diff = (a: number, b: number): number => { const u = a * 4, v = b * 4; return (p.dati[u]! - p.dati[v]!) ** 2 + (p.dati[u + 1]! - p.dati[v + 1]!) ** 2 + (p.dati[u + 2]! - p.dati[v + 2]!) ** 2; };
  let somma = 0, quanti = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of D) if (x + dx >= 0 && x + dx < w && y + dy < h) { somma += diff(y * w + x, (y + dy) * w + x + dx); quanti++; }
  const beta = somma ? 1 / ((2 * somma) / quanti) : 0, GAMMA = 50;
  const legami = D.map(([dx, dy]) => {
    const f = new Float32Array(n), g = GAMMA / Math.hypot(dx, dy);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x + dx >= 0 && x + dx < w && y + dy < h) f[y * w + x] = g * Math.exp(-beta * diff(y * w + x, (y + dy) * w + x + dx));
    return f;
  }) as [Float32Array, Float32Array, Float32Array, Float32Array];

  const sogg = new Miscela(n), sfon = new Miscela(n), FORTE = 9 * GAMMA;
  sogg.avvia(p, dentro, 7); sfon.avvia(p, fuori, 11);
  sogg.impara(p, dentro); sfon.impara(p, fuori);
  const tira = new Float32Array(n);
  let ris!: Uint8Array;
  for (let giro = 0; giro < (o.giri ?? 4); giro++) {
    sogg.assegna(p, dentro); sfon.assegna(p, fuori);
    sogg.impara(p, dentro); sfon.impara(p, fuori);
    for (let i = 0; i < n; i++) {
      if (stato[i] === SFONDO) tira[i] = -FORTE;
      else if (stato[i] === SOGGETTO) tira[i] = FORTE;
      else { const a = p.dati[i * 4]!, b = p.dati[i * 4 + 1]!, c = p.dati[i * 4 + 2]!; tira[i] = sfon.costo(a, b, c) - sogg.costo(a, b, c); }
    }
    ris = tagliaGriglia(w, h, tira, legami);
    let cambi = 0;
    for (let i = 0; i < n; i++) if (stato[i]! >= 2) { const s = ris[i] ? FORSE_SOGGETTO : FORSE_SFONDO; if (s !== stato[i]) { stato[i] = s; cambi++; } }
    if (cambi < n * 0.0006) break;
  }
  const f = new Uint8Array(n);
  for (let i = 0; i < n; i++) f[i] = stato[i]! & 1 ? 255 : 0;
  return ridimensiona({ w, h, dati: f }, img.w, img.h);
}

/**
 * Fa aderire il bordo della maschera a quello dell'immagine (filtro guidato di He, Sun e Tang, guida a colori).
 * Lavora solo in una fascia intorno al bordo: l'interno e l'esterno restano com'erano.
 */
export function aderisci(img: Pixel, m: Maschera, raggio: number, nettezza = 0.75, eps = 6e-4): Maschera {
  const { w, h } = m, n = w * h, g = img.w === w && img.h === h ? img : riduci(img, Math.max(w, h));
  if (g.w !== w || g.h !== h) return m;
  const r = Math.max(2, Math.round(raggio)), box = (c: Float32Array): Float32Array => media(c, w, h, r);
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), P = new Float32Array(n);
  for (let i = 0; i < n; i++) { R[i] = g.dati[i * 4]! / 255; G[i] = g.dati[i * 4 + 1]! / 255; B[i] = g.dati[i * 4 + 2]! / 255; P[i] = m.dati[i]! / 255; }
  const per = (a: Float32Array, b: Float32Array): Float32Array => { const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = a[i]! * b[i]!; return f; };
  const mR = box(R), mG = box(G), mB = box(B), mP = box(P), rr = box(per(R, R)), rg = box(per(R, G)), rb = box(per(R, B)), gg = box(per(G, G)), gb = box(per(G, B)), bb = box(per(B, B));
  const pr = box(per(R, P)), pg = box(per(G, P)), pb = box(per(B, P)), aR = new Float32Array(n), aG = new Float32Array(n), aB = new Float32Array(n), b0 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = rr[i]! - mR[i]! * mR[i]! + eps, b = rg[i]! - mR[i]! * mG[i]!, c = rb[i]! - mR[i]! * mB[i]!, d = gg[i]! - mG[i]! * mG[i]! + eps, e = gb[i]! - mG[i]! * mB[i]!, f = bb[i]! - mB[i]! * mB[i]! + eps;
    const x = pr[i]! - mR[i]! * mP[i]!, y = pg[i]! - mG[i]! * mP[i]!, z = pb[i]! - mB[i]! * mP[i]!;
    const A = d * f - e * e, C = c * e - b * f, E = b * e - c * d, det = a * A + b * C + c * E, k = det ? 1 / det : 0;
    aR[i] = (A * x + C * y + E * z) * k; aG[i] = (C * x + (a * f - c * c) * y + (b * c - a * e) * z) * k; aB[i] = (E * x + (b * c - a * e) * y + (a * d - b * b) * z) * k;
    b0[i] = mP[i]! - aR[i]! * mR[i]! - aG[i]! * mG[i]! - aB[i]! * mB[i]!;
  }
  const qR = box(aR), qG = box(aG), qB = box(aB), q0 = box(b0), f = new Uint8Array(n), bordo = 0.5 * (1 - nettezza) + 0.02;
  for (let i = 0; i < n; i++) {
    // Fuori dalla fascia la media locale della maschera è 0 o 1: lì non si tocca niente.
    if (mP[i]! < 0.002 || mP[i]! > 0.998) { f[i] = m.dati[i]!; continue; }
    const q = qR[i]! * R[i]! + qG[i]! * G[i]! + qB[i]! * B[i]! + q0[i]!, t = Math.max(0, Math.min(1, (q - 0.5 + bordo) / (2 * bordo)));
    f[i] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  return { w, h, dati: f };
}

function media(d: Float32Array, w: number, h: number, r: number): Float32Array {
  const a = new Float32Array(d.length), b = new Float32Array(d.length);
  for (let y = 0; y < h; y++) {
    const o = y * w;
    let s = 0, n = 0;
    for (let x = 0; x <= Math.min(w - 1, r); x++) { s += d[o + x]!; n++; }
    for (let x = 0; x < w; x++) { a[o + x] = s / n; if (x + r + 1 < w) { s += d[o + x + r + 1]!; n++; } if (x - r >= 0) { s -= d[o + x - r]!; n--; } }
  }
  for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let y = 0; y <= Math.min(h - 1, r); y++) { s += a[y * w + x]!; n++; }
    for (let y = 0; y < h; y++) { b[y * w + x] = s / n; if (y + r + 1 < h) { s += a[(y + r + 1) * w + x]!; n++; } if (y - r >= 0) { s -= a[(y - r) * w + x]!; n--; } }
  }
  return b;
}

/** Bacchetta: prende la zona di colore simile intorno al punto toccato. */
export function bacchetta(img: Pixel, x: number, y: number, tolleranza: number, contigua = true): Maschera {
  const { w, h } = img, n = w * h, f = new Uint8Array(n), px = Math.max(0, Math.min(w - 1, Math.round(x))), py = Math.max(0, Math.min(h - 1, Math.round(y)));
  // Colore di partenza: media di un quadratino, così un pixel strano non rovina la scelta.
  let r = 0, g = 0, b = 0, k = 0;
  for (let yy = Math.max(0, py - 2); yy <= Math.min(h - 1, py + 2); yy++) for (let xx = Math.max(0, px - 2); xx <= Math.min(w - 1, px + 2); xx++) { const i = (yy * w + xx) * 4; r += img.dati[i]!; g += img.dati[i + 1]!; b += img.dati[i + 2]!; k++; }
  r /= k; g /= k; b /= k;
  const lim = (tolleranza / 100) * 190, l2 = lim * lim;
  const simile = (i: number): boolean => { const o = i * 4, dr = img.dati[o]! - r, dg = img.dati[o + 1]! - g, db = img.dati[o + 2]! - b, m = (r + img.dati[o]!) / 512; return (2 + m) * dr * dr * 0.4 + 4 * dg * dg * 0.4 + (3 - m) * db * db * 0.4 <= l2; };
  if (!contigua) { for (let i = 0; i < n; i++) if (simile(i)) f[i] = 255; } else {
    const pila = [py * w + px];
    f[py * w + px] = 255;
    while (pila.length) {
      const i = pila.pop()!, xx = i % w;
      if (xx > 0 && !f[i - 1] && simile(i - 1)) { f[i - 1] = 255; pila.push(i - 1); }
      if (xx < w - 1 && !f[i + 1] && simile(i + 1)) { f[i + 1] = 255; pila.push(i + 1); }
      if (i >= w && !f[i - w] && simile(i - w)) { f[i - w] = 255; pila.push(i - w); }
      if (i < n - w && !f[i + w] && simile(i + w)) { f[i + w] = 255; pila.push(i + w); }
    }
  }
  const c = sfocaCampo(Float32Array.from(f), w, h, 1);
  for (let i = 0; i < n; i++) f[i] = Math.max(0, Math.min(255, Math.round((c[i]! - 96) * 2.6)));
  return { w, h, dati: f };
}
