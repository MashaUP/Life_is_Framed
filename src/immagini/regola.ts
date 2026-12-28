// Regolazioni della foto, calcolate sui pixel. Funzioni pure: lo stesso codice serve anteprima ed esportazione, cambia solo la risoluzione.
import { rgb } from '../nucleo/colore.ts';
import { casuale } from '../nucleo/rumore.ts';
import { filtro as trovaFiltro } from '../modelli/preset.ts';
import type { Regolazioni } from '../nucleo/tipi.ts';

export interface Raster { w: number; h: number; dati: Uint8ClampedArray }

export interface OpzioniRegola {
  /** Pixel per unità di pagina: raggi e grana restano uguali a qualsiasi risoluzione. */
  scala: number;
  /** 1 = a fuoco, 0 = sfocato; stesse dimensioni dell'immagine. */
  fuoco?: Float32Array | null;
  seme?: number;
  /** L'immagine è solo un pezzo di una più grande: dove comincia, e quanto misura quella intera. Vignettatura, grana e colori ai bordi seguono la foto, non il pezzo. */
  parte?: Parte;
}
export interface Parte { x: number; y: number; w: number; h: number }

const mezzo = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Curva di tono per un canale: esposizione, contrasto, ombre, luci, neri. Entra ed esce tra 0 e 1. */
export function curvaTono(x: number, r: Pick<Regolazioni, 'esposizione' | 'contrasto' | 'ombre' | 'luci' | 'neri'>): number {
  let v = x;
  if (r.esposizione) { const k = 2 ** (r.esposizione / 50); v = v * k; if (v > 0.8 && k > 1) v = 0.8 + (1 - Math.exp(-(v - 0.8) / 0.2)) * 0.2; }
  if (r.ombre) v += (r.ombre / 100) * 1.5 * v * (1 - v) ** 3 + (r.ombre > 0 ? (r.ombre / 100) * 0.03 * (1 - v) ** 4 : 0);
  if (r.luci) v += (r.luci / 100) * 1.35 * v ** 3 * (1 - v) + (r.luci < 0 ? (r.luci / 100) * 0.06 * v ** 4 : 0);
  if (r.contrasto) { const c = r.contrasto / 100; if (c > 0) { const s = v * v * (3 - 2 * v); v += (s - v) * c * 1.15; } else v = 0.5 + (v - 0.5) * (1 + c * 0.62); }
  if (r.neri) { const n = r.neri / 100; v = v * (1 - n * 0.3) + n * 0.15; }
  return mezzo(v);
}

/** Applica tutte le regolazioni sul posto. */
export function regola(p: Raster, r: Regolazioni, o: OpzioniRegola): void {
  const { scala } = o, q = o.parte ?? { x: 0, y: 0, w: p.w, h: p.h };
  if (r.dipinto > 0) dipingi(p, r.dipinto / 100, scala);
  if (r.sfocatura > 0 && o.fuoco) profondita(p, o.fuoco, (r.sfocatura / 100) * 26 * scala);
  toni(p, r);
  if (r.bloom > 0) luminoso(p, (r.bloom / 100) * 0.95, 34 * scala, 0.56);
  if (r.morbido > 0) luminoso(p, (r.morbido / 100) * 0.72, 15 * scala, 0);
  if (r.aberrazione > 0) aberra(p, (r.aberrazione / 100) * 9 * scala, q);
  if (r.matita > 0) matita(p, r.matita / 100, scala, q);
  if (r.vignetta) vignetta(p, r.vignetta / 100, q);
  if (r.grana > 0) grana(p, (r.grana / 100) * 46, Math.max(1, 1.5 * scala), o.seme ?? 1, q);
}

function toni(p: Raster, r: Regolazioni): void {
  const f = trovaFiltro(r.filtro), forza = f ? r.filtroForza / 100 : 0;
  const sat = 1 + Math.max(-1, (r.saturazione + (f ? f.saturazione * forza : 0)) / 100);
  const niente = !r.esposizione && !r.contrasto && !r.ombre && !r.luci && !r.neri && !r.temperatura && !r.tinta && sat === 1 && !f;
  if (niente) return;
  const t = r.temperatura / 100, g = r.tinta / 100, kr = 1 + t * 0.2 + g * 0.06, kg = 1 - g * 0.12 + t * 0.02, kb = 1 - t * 0.24 + g * 0.06;
  const L = [kr, kg, kb].map((k) => { const l = new Float32Array(256); for (let i = 0; i < 256; i++) l[i] = curvaTono(mezzo((i / 255) * k), r) * 255; return l; }) as [Float32Array, Float32Array, Float32Array];
  const o = f ? rgb(f.ombre) : { r: 0, g: 0, b: 0 }, u = f ? rgb(f.luci) : { r: 0, g: 0, b: 0 }, fo = f ? f.ombreForza * forza : 0, fl = f ? f.luciForza * forza : 0;
  // Pesi per luminosità: quanto agisce la tinta delle ombre e quella delle luci
  const po = new Float32Array(256), pl = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const x = i / 255; po[i] = (1 - x) ** 1.8 * fo; pl[i] = x ** 1.6 * fl; }
  const d = p.dati;
  for (let i = 0; i < d.length; i += 4) {
    let R = L[0][d[i]!]!, G = L[1][d[i + 1]!]!, B = L[2][d[i + 2]!]!;
    const y = 0.299 * R + 0.587 * G + 0.114 * B;
    R = y + (R - y) * sat; G = y + (G - y) * sat; B = y + (B - y) * sat;
    if (f) {
      const k = y < 0 ? 0 : y > 255 ? 255 : y | 0, a = po[k]!, b = pl[k]!, sh = 0.36 + (y / 255) * 0.9;
      R += (o.r * sh + y * 0.35 - R) * a; G += (o.g * sh + y * 0.35 - G) * a; B += (o.b * sh + y * 0.35 - B) * a;
      R += ((u.r * y) / 236 - R) * b; G += ((u.g * y) / 236 - G) * b; B += ((u.b * y) / 236 - B) * b;
    }
    d[i] = R; d[i + 1] = G; d[i + 2] = B;
  }
}

// ── Sfocature ───────────────────────────────────────────────────────────────────────────────────────────────

interface Piccola { w: number; h: number; k: number; c: [Float32Array, Float32Array, Float32Array]; a: Float32Array }

/** Copia ridotta e sfocata. «peso» esclude i pixel del soggetto, così il suo colore non sbava sullo sfondo. */
function sfocata(p: Raster, raggio: number, peso: ((i: number) => number) | null, luce: ((v: number) => number) | null = null): Piccola {
  const k = Math.max(1, Math.min(12, Math.floor(raggio / 3.2))), w = Math.max(1, Math.ceil(p.w / k)), h = Math.max(1, Math.ceil(p.h / k)), n = w * h;
  const c: [Float32Array, Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], a = new Float32Array(n);
  for (let y = 0; y < p.h; y++) {
    const q = Math.floor(y / k) * w;
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x, j = i * 4, z = q + Math.floor(x / k);
      let m = peso ? peso(i) : 1;
      if (luce) { const y0 = 0.299 * p.dati[j]! + 0.587 * p.dati[j + 1]! + 0.114 * p.dati[j + 2]!; const l = luce(y0 / 255); a[z]! += 1; c[0][z]! += p.dati[j]! * l; c[1][z]! += p.dati[j + 1]! * l; c[2][z]! += p.dati[j + 2]! * l; continue; }
      if (m < 1e-3) m = 1e-3;
      a[z]! += m; c[0][z]! += p.dati[j]! * m; c[1][z]! += p.dati[j + 1]! * m; c[2][z]! += p.dati[j + 2]! * m;
    }
  }
  const r = Math.max(1, Math.round(raggio / k / 1.7));
  for (const x of [...c, a]) scatola3(x, w, h, r);
  for (let i = 0; i < n; i++) { const m = a[i]! || 1; c[0][i]! /= m; c[1][i]! /= m; c[2][i]! /= m; }
  return { w, h, k, c, a };
}

function scatola3(d: Float32Array, w: number, h: number, r: number): void {
  let a: Float32Array = d, b: Float32Array = new Float32Array(d.length);
  const k = 1 / (2 * r + 1);
  for (let giro = 0; giro < 3; giro++) {
    for (let y = 0; y < h; y++) { const o = y * w; let s = a[o]! * (r + 1); for (let x = 1; x <= r; x++) s += a[o + Math.min(w - 1, x)]!; for (let x = 0; x < w; x++) { b[o + x] = s * k; s += a[o + Math.min(w - 1, x + r + 1)]! - a[o + Math.max(0, x - r)]!; } }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) { let s = a[x]! * (r + 1); for (let y = 1; y <= r; y++) s += a[Math.min(h - 1, y) * w + x]!; for (let y = 0; y < h; y++) { b[y * w + x] = s * k; s += a[Math.min(h - 1, y + r + 1) * w + x]! - a[Math.max(0, y - r) * w + x]!; } }
    [a, b] = [b, a];
  }
  if (a !== d) d.set(a);
}

/** Sfoca tutta l'immagine allo stesso modo. */
export function sfocaTutto(p: Raster, raggio: number): void {
  const n = p.w * p.h, q = new Float32Array(n), d = p.dati;
  for (let c = 0; c < 3; c++) { for (let i = 0; i < n; i++) q[i] = d[i * 4 + c]!; scatola3(q, p.w, p.h, Math.max(1, Math.round(raggio))); for (let i = 0; i < n; i++) d[i * 4 + c] = q[i]!; }
}

function campione(q: Float32Array, w: number, h: number, x: number, y: number): number {
  const sx = x < 0 ? 0 : x > w - 1 ? w - 1 : x, sy = y < 0 ? 0 : y > h - 1 ? h - 1 : y, x0 = sx | 0, y0 = sy | 0, x1 = x0 + 1 < w ? x0 + 1 : x0, y1 = y0 + 1 < h ? y0 + 1 : y0, u = sx - x0, v = sy - y0;
  return (q[y0 * w + x0]! * (1 - u) + q[y0 * w + x1]! * u) * (1 - v) + (q[y1 * w + x0]! * (1 - u) + q[y1 * w + x1]! * u) * v;
}

/** Profondità di campo: lo sfondo si sfoca, il soggetto resta nitido e senza aloni. */
function profondita(p: Raster, fuoco: Float32Array, raggio: number): void {
  if (raggio < 0.6) return;
  const s = sfocata(p, raggio, (i) => 1 - fuoco[i]!), d = p.dati;
  for (let y = 0; y < p.h; y++) {
    const sy = (y + 0.5) / s.k - 0.5;
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x, f = fuoco[i]!;
      if (f >= 0.998) continue;
      const sx = (x + 0.5) / s.k - 0.5, j = i * 4;
      for (let c = 0; c < 3; c++) d[j + c] = d[j + c]! * f + campione(s.c[c]!, s.w, s.h, sx, sy) * (1 - f);
    }
  }
}

/** Luce che trabocca dalle zone chiare (soglia > 0) o da tutta la foto (soglia 0): fusione «schermo». */
function luminoso(p: Raster, forza: number, raggio: number, soglia: number): void {
  const s = sfocata(p, Math.max(2, raggio), null, soglia > 0 ? (v) => { const t = Math.max(0, (v - soglia) / (1 - soglia)); return t * t * (3 - 2 * t); } : null), d = p.dati;
  for (let y = 0; y < p.h; y++) {
    const sy = (y + 0.5) / s.k - 0.5;
    for (let x = 0; x < p.w; x++) {
      const j = (y * p.w + x) * 4, sx = (x + 0.5) / s.k - 0.5;
      for (let c = 0; c < 3; c++) { const a = d[j + c]!, b = campione(s.c[c]!, s.w, s.h, sx, sy) * (soglia > 0 ? 1 : 0.62) * forza; d[j + c] = 255 - ((255 - a) * (255 - b)) / 255; }
    }
  }
}

/** I canali rosso e blu si separano verso i bordi, come in un obiettivo economico. */
function aberra(p: Raster, px: number, q0: Parte): void {
  if (px < 0.3) return;
  const { w, h, dati: d } = p, s = d.slice(), cx = q0.w / 2 - q0.x, cy = q0.h / 2 - q0.y, m = Math.hypot(q0.w / 2, q0.h / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / m, dy = (y - cy) / m, q = (dx * dx + dy * dy) * px, j = (y * w + x) * 4;
      const rx = Math.max(0, Math.min(w - 1, Math.round(x - dx * q))), ry = Math.max(0, Math.min(h - 1, Math.round(y - dy * q))), bx = Math.max(0, Math.min(w - 1, Math.round(x + dx * q))), by = Math.max(0, Math.min(h - 1, Math.round(y + dy * q)));
      d[j] = s[(ry * w + rx) * 4]!; d[j + 2] = s[(by * w + bx) * 4 + 2]!;
    }
  }
}

function vignetta(p: Raster, v: number, q0: Parte): void {
  const { w, h, dati: d } = p, mx = q0.w / 2, my = q0.h / 2, cx = mx - q0.x, cy = my - q0.y;
  for (let y = 0; y < h; y++) {
    const dy = ((y - cy) / my) ** 2;
    for (let x = 0; x < w; x++) {
      const q = Math.sqrt(((x - cx) / mx) ** 2 + dy) / 1.4142, t = mezzo((q - 0.34) / 0.66), s = t * t * (3 - 2 * t), j = (y * w + x) * 4;
      if (v >= 0) { const k = 1 - s * v * 0.86; d[j]! *= k; d[j + 1]! *= k; d[j + 2]! *= k; } else { const k = -v * s * 0.8; d[j]! += (255 - d[j]!) * k; d[j + 1]! += (255 - d[j + 1]!) * k; d[j + 2]! += (255 - d[j + 2]!) * k; }
    }
  }
}

let rumoreGrana: Int8Array | null = null;
/** Quadrato 256×256 di rumore quasi gaussiano, calcolato una volta sola. */
export function tesseraGrana(): Int8Array {
  if (rumoreGrana) return rumoreGrana;
  const r = casuale(77), t = new Int8Array(65536);
  for (let i = 0; i < t.length; i++) t[i] = Math.round((r() + r() + r() + r() - 2) * 63);
  rumoreGrana = t;
  return t;
}

function grana(p: Raster, forza: number, dimensione: number, seme: number, q0: Parte): void {
  const { w, h, dati: d } = p, t = tesseraGrana(), k = 1 / dimensione, ox = (seme * 37) % 256, oy = (seme * 91) % 256, f = forza / 64;
  for (let y = 0; y < h; y++) {
    const v = (y + q0.y) * k + oy, y0 = v | 0, fy = v - y0, a0 = (y0 & 255) << 8, a1 = ((y0 + 1) & 255) << 8;
    for (let x = 0; x < w; x++) {
      const u = (x + q0.x) * k + ox, x0 = u | 0, fx = u - x0, i0 = x0 & 255, i1 = (x0 + 1) & 255;
      const n = dimensione <= 1.01 ? t[a0 + i0]! : (t[a0 + i0]! * (1 - fx) + t[a0 + i1]! * fx) * (1 - fy) + (t[a1 + i0]! * (1 - fx) + t[a1 + i1]! * fx) * fy;
      const j = (y * w + x) * 4, l = d[j + 1]! / 255, q = n * f * (0.55 + 1.5 * l * (1 - l));
      d[j]! += q; d[j + 1]! += q; d[j + 2]! += q;
    }
  }
}

/** Matita: scherma colore con il negativo sfocato, poi ripassa i bordi. */
function matita(p: Raster, forza: number, scala: number, q0: Parte): void {
  const { w, h, dati: d } = p, n = w * h, g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = 0.299 * d[i * 4]! + 0.587 * d[i * 4 + 1]! + 0.114 * d[i * 4 + 2]!;
  const b = g.slice();
  scatola3(b, w, h, Math.max(1, Math.round(3.4 * scala)));
  const t = tesseraGrana();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, base = Math.min(255, (g[i]! * 255) / Math.max(1, b[i]!)), trat = g[i]! < 105 ? ((x + q0.x + (y + q0.y) * 0.55) / scala) % 5.5 < 1.7 ? (105 - g[i]!) * 0.85 : 0 : g[i]! < 60 ? 30 : 0;
      const segno = 255 - Math.min(255, Math.max(0, (255 - base) * 3.1 - 10) + trat + (255 - g[i]!) * 0.09), v = segno + t[(((y + q0.y) & 255) << 8) + ((x + q0.x) & 255)]! * 0.07;
      const j = i * 4;
      d[j] = d[j]! + (v * 0.985 + 1 - d[j]!) * forza; d[j + 1] = d[j + 1]! + (v * 0.97 - d[j + 1]!) * forza; d[j + 2] = d[j + 2]! + (v * 0.935 - d[j + 2]!) * forza;
    }
  }
}

/**
 * Effetto dipinto: filtro di Kuwahara con otto finestre intorno al pixel, pesate in base a quanto sono uniformi.
 * Le tabelle delle somme rendono il costo indipendente dalla grandezza della pennellata; si lavora a strisce per non riempire la memoria.
 */
function dipingi(p: Raster, forza: number, scala: number): void {
  const { w, h, dati: d } = p, r = Math.max(1, Math.round((1.4 + forza * 5.2) * scala)), mix = Math.min(1, forza * 1.7), src = d.slice(), W = w + 1;
  const STRISCIA = 192, S = new Float64Array(W * (STRISCIA + 2 * r + 2) * 4);
  // Finestre (x0, y0, x1, y1) rispetto al pixel: quattro quadranti e quattro rettangoli di lato
  const m = Math.max(1, Math.round(r * 0.55)), F = [[-r, -r, 0, 0], [0, -r, r, 0], [0, 0, r, r], [-r, 0, 0, r], [-m, -r, m, 0], [0, -m, r, m], [-m, 0, m, r], [-r, -m, 0, m]] as const;
  for (let y0 = 0; y0 < h; y0 += STRISCIA) {
    const su = Math.max(0, y0 - r), giu = Math.min(h, y0 + STRISCIA + r + 1), alt = giu - su;
    S.fill(0, 0, W * 4);
    for (let y = 0; y < alt; y++) {
      let R = 0, G = 0, B = 0, Q = 0;
      const o = (y + 1) * W * 4, u = y * W * 4;
      S[o] = S[o + 1] = S[o + 2] = S[o + 3] = 0;
      for (let x = 0; x < w; x++) {
        const j = ((su + y) * w + x) * 4, a = src[j]!, b = src[j + 1]!, c = src[j + 2]!, l = 0.299 * a + 0.587 * b + 0.114 * c, k = (x + 1) * 4;
        R += a; G += b; B += c; Q += l * l;
        S[o + k] = S[u + k]! + R; S[o + k + 1] = S[u + k + 1]! + G; S[o + k + 2] = S[u + k + 2]! + B; S[o + k + 3] = S[u + k + 3]! + Q;
      }
    }
    for (let y = y0; y < Math.min(h, y0 + STRISCIA); y++) {
      for (let x = 0; x < w; x++) {
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (const f of F) {
          const xa = x + f[0] < 0 ? 0 : x + f[0], ya = y + f[1] < 0 ? 0 : y + f[1], xb = x + f[2] >= w ? w - 1 : x + f[2], yb = y + f[3] >= h ? h - 1 : y + f[3];
          const a = ((ya - su) * W + xa) * 4, b = ((ya - su) * W + xb + 1) * 4, c = ((yb - su + 1) * W + xa) * 4, e = ((yb - su + 1) * W + xb + 1) * 4, n = 1 / ((xb - xa + 1) * (yb - ya + 1));
          const R = (S[e]! - S[b]! - S[c]! + S[a]!) * n, G = (S[e + 1]! - S[b + 1]! - S[c + 1]! + S[a + 1]!) * n, B = (S[e + 2]! - S[b + 2]! - S[c + 2]! + S[a + 2]!) * n, Q = (S[e + 3]! - S[b + 3]! - S[c + 3]! + S[a + 3]!) * n;
          const l = 0.299 * R + 0.587 * G + 0.114 * B, v = Q - l * l, k = 1 / (1 + (v > 0 ? v : 0) * 0.09), q = k * k * k * k;
          sr += R * q; sg += G * q; sb += B * q; sw += q;
        }
        const j = (y * w + x) * 4;
        d[j] = src[j]! + (sr / sw - src[j]!) * mix; d[j + 1] = src[j + 1]! + (sg / sw - src[j + 1]!) * mix; d[j + 2] = src[j + 2]! + (sb / sw - src[j + 2]!) * mix;
      }
    }
  }
}

/** Mappa di fuoco radiale o a fascia (per i soggetti si usa la maschera). */
export function mappaFuoco(w: number, h: number, r: Regolazioni, q: Parte = { x: 0, y: 0, w, h }): Float32Array {
  const f = new Float32Array(w * h), lato = Math.min(q.w, q.h), cx = r.fuocoX * q.w - q.x, cy = r.fuocoY * q.h - q.y, dentro = r.fuocoRaggio * lato, orlo = Math.max(1, r.fuocoSfuma * lato);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = r.sfocaturaModo === 'fascia' ? Math.abs(y - cy) : Math.hypot(x - cx, y - cy), t = mezzo(1 - (d - dentro) / orlo); f[y * w + x] = t * t * (3 - 2 * t); }
  return f;
}
