// «Foto dipinta»: la foto diventa un'illustrazione a piani di colore, con i bordi netti e poche pennellate larghe.
// Prima si pensa il quadro a una misura fissa (piani, colori, pennellate), poi lo si stende a qualunque misura: anteprima e file finale coincidono.
import type { Volto } from './volti.ts';
export interface Raster { w: number; h: number; dati: Uint8ClampedArray }
export interface StileDipinto { /** 0 = quasi solo piani, 100 = ogni particolare. */ dettagli: number; /** 0 = colore steso, 100 = pennellate bene in vista. */ pennello: number; /** Quanto si semplifica ciò che sta fuori dal soggetto, 0–100. */ sfondo?: number }
export interface Attenzioni { /** Volti trovati, nelle misure del raster. */ volti?: readonly Volto[]; /** Dove sta il soggetto (0–255), se si sa. */ soggetto?: Uint8Array | null }
export interface Dipinto { w: number; h: number; /** Il piano di ogni punto e il colore di ogni piano. */ di: Uint16Array; tinte: Uint8ClampedArray; /** La sfumatura lenta della foto, a metà misura. */ velo: Uint8ClampedArray; vw: number; vh: number; /** Le pennellate, una dopo l'altra. */ colpi: Float32Array; quanti: number }

/** Lato lungo a cui si pensa il quadro. */
export const LATO_DIPINTO = 1152;
const caso = (x: number, y: number, s: number): number => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const passa = (a: number, b: number, v: number): number => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };

/** Media su un quadrato di raggio r, in due passate. */
function scatola(a: Float32Array, w: number, h: number, r: number, t: Float32Array, c: Float32Array): void {
  if (r < 1) return; const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = a[o]! * (r + 1); for (let x = 1; x <= r; x++) s += a[o + (x < w ? x : w - 1)]!; for (let x = 0; x < w; x++) { t[o + x] = s * k; const p = x + r + 1, q = x - r; s += a[o + (p < w ? p : w - 1)]! - a[o + (q > 0 ? q : 0)]!; } }
  for (let x = 0; x < w; x++) { let s = t[x]! * (r + 1); for (let y = 1; y <= r; y++) s += t[(y < h ? y : h - 1) * w + x]!; c[x] = s; }
  for (let y = 0; y < h; y++) { const p = y + r + 1, q = y - r, op = (p < h ? p : h - 1) * w, oq = (q > 0 ? q : 0) * w, o = y * w; for (let x = 0; x < w; x++) { a[o + x] = c[x]! * k; c[x]! += t[op + x]! - t[oq + x]!; } }
}
type Tre = [Float32Array, Float32Array, Float32Array];
const luce = (c: Tre, q: Float32Array): Float32Array => { const [a, b, e] = c; for (let i = 0; i < q.length; i++) q[i] = 0.299 * a[i]! + 0.587 * b[i]! + 0.114 * e[i]!; return q; };

/** Filtro guidato (He e altri): liscia le superfici e lascia i bordi della guida. */
function guidato(c: readonly Float32Array[], I: Float32Array, w: number, h: number, r: number, eps: number, t: Float32Array, l: Float32Array): Float32Array[] {
  const n = w * h, mI = I.slice(), II = new Float32Array(n), a = new Float32Array(n); for (let i = 0; i < n; i++) II[i] = I[i]! * I[i]!; scatola(mI, w, h, r, t, l); scatola(II, w, h, r, t, l);
  return c.map((p) => { const mp = p.slice(); for (let i = 0; i < n; i++) a[i] = I[i]! * p[i]!; scatola(mp, w, h, r, t, l); scatola(a, w, h, r, t, l); for (let i = 0; i < n; i++) { const m = mI[i]!, v = (a[i]! - m * mp[i]!) / (II[i]! - m * m + eps); a[i] = v; mp[i]! -= v * m; } scatola(mp, w, h, r, t, l); scatola(a, w, h, r, t, l); for (let i = 0; i < n; i++) mp[i]! += a[i]! * I[i]!; return mp; });
}

const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
/** Radice cubica con una tavola: si chiama milioni di volte. */
const CUB = new Float32Array(4097); for (let i = 0; i <= 4096; i++) CUB[i] = Math.cbrt(i / 4096); const cub = (v: number): number => { if (v < 0.02) return Math.cbrt(v < 0 ? 0 : v); const p = v * 4096, i = p | 0; return i >= 4096 ? 1 : CUB[i]! + (CUB[i + 1]! - CUB[i]!) * (p - i); };
/** OKLab ×100: le distanze somigliano a quelle che vede l'occhio. */
function inLab([R, G, B]: Tre): Tre {
  const n = R.length, L = new Float32Array(n), a = new Float32Array(n), b = new Float32Array(n), q = (v: number): number => LIN[v <= 0 ? 0 : v >= 255 ? 255 : (v + 0.5) | 0]!;
  for (let i = 0; i < n; i++) { const r = q(R[i]!), g = q(G[i]!), c = q(B[i]!), l = cub(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * c), m = cub(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * c), s = cub(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * c); L[i] = 100 * (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s); a[i] = 126 * (1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s); b[i] = 126 * (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s); }
  return [L, a, b];
}

/** Tessere piccole che seguono i bordi (Felzenszwalb e Huttenlocher): da qui in poi si ragiona su qualche migliaio di pezzi invece che su un milione di punti. */
function tessere([L, A, B]: Tre, w: number, h: number, k: number, minimo: number): { di: Int32Array; quante: number } {
  const n = w * h, su = new Int32Array(n), misura = new Int32Array(n).fill(1), dentro = new Float32Array(n), conta = new Int32Array(257), peso = new Uint8Array(n * 2), ordine = new Int32Array(n * 2); for (let i = 0; i < n; i++) su[i] = i;
  const d = (i: number, j: number): number => { const x = L[i]! - L[j]!, y = A[i]! - A[j]!, z = B[i]! - B[j]!, v = Math.sqrt(x * x + y * y + z * z) * 10; return v > 254 ? 254 : v | 0; };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const a = x < w - 1 ? d(i, i + 1) : 255, b = y < h - 1 ? d(i, i + w) : 255; peso[i * 2] = a; peso[i * 2 + 1] = b; conta[a + 1]!++; conta[b + 1]!++; }
  for (let i = 1; i < 257; i++) conta[i]! += conta[i - 1]!; const fine = conta[255]!, qui = conta.slice(); for (let e = 0; e < n * 2; e++) ordine[qui[peso[e]!]!++] = e;
  const trova = (i: number): number => { while (su[i] !== i) { su[i] = su[su[i]!]!; i = su[i]!; } return i; };
  const lega = (a: number, b: number, p: number): void => { if (misura[a]! < misura[b]!) { const c = a; a = b; b = c; } su[b] = a; misura[a]! += misura[b]!; dentro[a] = p; };
  for (let q = 0; q < fine; q++) { const e = ordine[q]!, i = e >> 1, a = trova(i), b = trova(e & 1 ? i + w : i + 1); if (a === b) continue; const p = peso[e]!; if (p <= Math.min(dentro[a]! + k / misura[a]!, dentro[b]! + k / misura[b]!)) lega(a, b, p); }
  for (let q = 0; q < fine; q++) { const e = ordine[q]!, i = e >> 1, a = trova(i), b = trova(e & 1 ? i + w : i + 1); if (a !== b && (misura[a]! < minimo || misura[b]! < minimo)) lega(a, b, peso[e]!); }
  const di = new Int32Array(n), num = new Int32Array(n).fill(-1); let m = 0; for (let i = 0; i < n; i++) { const r = trova(i); if (num[r] === -1) num[r] = m++; di[i] = num[r]!; } return { di, quante: m };
}

/** Unisce le tessere vicine finché un confine costa più di quello che racconta. «bada» dice dove i particolari contano. */
function macchie(Lab: Tre, w: number, h: number, lambda: number, peso: Float32Array, bada: Float32Array, minima: number): { di: Int32Array; quante: number } {
  const n = w * h, [L, A, B] = Lab, { di, quante: m } = tessere(Lab, w, h, 40, 6), area = new Float64Array(m), sL = new Float64Array(m), sA = new Float64Array(m), sB = new Float64Array(m), sP = new Float64Array(m), sC = new Float64Array(m), vic: Map<number, number>[] = Array.from({ length: m }, () => new Map());
  for (let i = 0; i < n; i++) { const k = di[i]!; area[k]!++; sL[k]! += L[i]!; sA[k]! += A[i]!; sB[k]! += B[i]!; sP[k]! += peso[i]!; sC[k]! += bada[i]!; }
  const tocca = (a: number, b: number): void => { vic[a]!.set(b, (vic[a]!.get(b) ?? 0) + 1); vic[b]!.set(a, (vic[b]!.get(a) ?? 0) + 1); };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const a = di[i]!; if (x < w - 1 && di[i + 1] !== a) tocca(a, di[i + 1]!); if (y < h - 1 && di[i + w] !== a) tocca(a, di[i + w]!); }
  const papa = new Int32Array(m), timbro = new Int32Array(m); for (let i = 0; i < m; i++) papa[i] = i;
  const costo = (a: number, b: number, l: number): number => { const p = area[a]!, q = area[b]!, x = sL[a]! / p - sL[b]! / q, y = sA[a]! / p - sA[b]! / q, z = sB[a]! / p - sB[b]! / q; return ((p * q) / (p + q)) * (x * x + y * y + z * z) / l * ((sP[a]! + sP[b]!) / (p + q)); };
  let cap = 1 << 17, hc = new Float64Array(cap), hq = new Int32Array(cap * 3), hn = 0;
  const metti = (c: number, a: number, b: number): void => { if (hn === cap) { cap *= 2; const x = new Float64Array(cap), y = new Int32Array(cap * 3); x.set(hc); y.set(hq); hc = x; hq = y; } const t = timbro[a]! + timbro[b]!; let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (hc[p]! <= c) break; hc[i] = hc[p]!; hq[i * 3] = hq[p * 3]!; hq[i * 3 + 1] = hq[p * 3 + 1]!; hq[i * 3 + 2] = hq[p * 3 + 2]!; i = p; } hc[i] = c; hq[i * 3] = a; hq[i * 3 + 1] = b; hq[i * 3 + 2] = t; };
  const togli = (): void => { hn--; if (!hn) return; const c = hc[hn]!, a = hq[hn * 3]!, b = hq[hn * 3 + 1]!, t = hq[hn * 3 + 2]!; let i = 0; for (;;) { let f = 2 * i + 1; if (f >= hn) break; if (f + 1 < hn && hc[f + 1]! < hc[f]!) f++; if (hc[f]! >= c) break; hc[i] = hc[f]!; hq[i * 3] = hq[f * 3]!; hq[i * 3 + 1] = hq[f * 3 + 1]!; hq[i * 3 + 2] = hq[f * 3 + 2]!; i = f; } hc[i] = c; hq[i * 3] = a; hq[i * 3 + 1] = b; hq[i * 3 + 2] = t; };
  for (let a = 0; a < m; a++) for (const [b, l] of vic[a]!) if (a < b) metti(costo(a, b, l), a, b);
  const piccola = (a: number): boolean => area[a]! < minima * (1 - 0.88 * Math.min(1, sC[a]! / area[a]!));
  while (hn) {
    const c = hc[0]!, a = hq[0]!, b = hq[1]!, t = hq[2]!; togli(); if (papa[a] !== a || papa[b] !== b || timbro[a]! + timbro[b]! !== t || !vic[a]!.has(b)) continue; if (c > lambda && !piccola(a) && !piccola(b)) continue;
    const [g, p] = vic[a]!.size >= vic[b]!.size ? [a, b] : [b, a]; papa[p] = g; area[g]! += area[p]!; sL[g]! += sL[p]!; sA[g]! += sA[p]!; sB[g]! += sB[p]!; sP[g]! += sP[p]!; sC[g]! += sC[p]!; vic[g]!.delete(p); timbro[g]!++;
    for (const [q, l] of vic[p]!) { if (q === g) continue; const v = vic[q]!; v.delete(p); const s = (vic[g]!.get(q) ?? 0) + l; vic[g]!.set(q, s); v.set(g, s); } vic[p]!.clear(); for (const [q, l] of vic[g]!) metti(costo(g, q, l), g, q);
  }
  const capo = (i: number): number => { while (papa[i] !== i) { papa[i] = papa[papa[i]!]!; i = papa[i]!; } return i; }, nuovo = new Int32Array(m).fill(-1); let k = 0; for (let i = 0; i < n; i++) { const c = capo(di[i]!); if (nuovo[c] === -1) nuovo[c] = k++; di[i] = nuovo[c]!; } return { di, quante: k };
}

/** Arrotonda i confini come farebbe un pennello: vicino a un bordo ogni punto prende il piano più presente intorno. */
function arrotonda(di: Int32Array, w: number, h: number, r: number, giri: number, bada: Float32Array): void {
  const giro = (r: number): number[][] => { const o: number[][] = []; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.5) o.push([x, y]); return o; }, grande = giro(r), piccolo = giro(1), chi = new Int32Array(grande.length), conta = new Int32Array(grande.length); let da = di.slice();
  for (let g = 0; g < giri; g++) {
    for (let y = 0; y < h; y++) { const ya = Math.max(0, y - r) * w, yb = Math.min(h - 1, y + r) * w, o = y * w; for (let x = 0; x < w; x++) {
      const i = o + x, k = da[i]!, xa = x < r ? 0 : x - r, xb = x + r >= w ? w - 1 : x + r; if (da[ya + xa] === k && da[ya + xb] === k && da[yb + xa] === k && da[yb + xb] === k && da[o + xa] === k && da[o + xb] === k && da[ya + x] === k && da[yb + x] === k) { di[i] = k; continue; }
      let m = 0; for (const [dx, dy] of bada[i]! > 0.45 ? piccolo : grande) { const X = x + dx!, Y = y + dy!; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const q = da[Y * w + X]!; let j = 0; while (j < m && chi[j] !== q) j++; if (j === m) { chi[m] = q; conta[m++] = 1; } else conta[j]!++; }
      let best = k, bn = 0; for (let j = 0; j < m; j++) if (conta[j]! > bn || (conta[j] === bn && chi[j] === k)) { bn = conta[j]!; best = chi[j]!; } di[i] = best;
    } } if (g < giri - 1) da = di.slice();
  }
}

// ── Il pennello ─────────────────────────────────────────────────────────────────────────────────────────────
const SU = 160, SV = 40, QUANTE = 6;
interface Setole { copre: Float32Array; alto: Float32Array }
let setole: Setole[] | null = null;
function preparaSetole(): Setole[] {
  if (setole) return setole; const l: Setole[] = [];
  for (let q = 0; q < QUANTE; q++) {
    const copre = new Float32Array(SU * SV), alto = new Float32Array(SU * SV), riga = new Float32Array(SV), inizio = new Float32Array(SV), fine = new Float32Array(SV);
    const liscio = (s: number, passo: number, v: number): number => { const a = Math.floor(v / passo), f = v / passo - a, g = f * f * (3 - 2 * f); return caso(a, q, s) * (1 - g) + caso(a + 1, q, s) * g; };
    for (let v = 0; v < SV; v++) { riga[v] = 0.35 * liscio(1, 2.6, v) + 0.65 * liscio(2, 8, v); const orlo = Math.abs((v + 0.5) / SV * 2 - 1); inizio[v] = 0.02 + 0.07 * liscio(3, 3, v) + 0.1 * orlo ** 3; fine[v] = 1 - 0.03 - 0.26 * liscio(4, 2.6, v) ** 2 - 0.12 * orlo ** 3; }
    for (let v = 0; v < SV; v++) for (let u = 0; u < SU; u++) { const x = (u + 0.5) / SU, y = Math.abs((v + 0.5) / SV * 2 - 1), bordo = 0.93 + 0.07 * liscio(v < SV / 2 ? 5 : 6, 14, u), a = Math.min(1, Math.max(0, (x - inizio[v]!) / 0.05)), b = Math.min(1, Math.max(0, (fine[v]! - x) / 0.1)), c = Math.min(1, Math.max(0, (bordo - y) / 0.14)), asciutto = 1 - Math.max(0, (x - 0.5) / 0.5) * 0.45 * (riga[v]! < 0.4 ? 1 : 0); copre[v * SU + u] = a * b * c * asciutto; alto[v * SU + u] = riga[v]! * 0.8 + 0.2 * liscio(7 + v, 26, u); }
    l.push({ copre, alto });
  }
  return (setole = l);
}
/** Una pennellata: centro, direzione, mezza lunghezza, mezza larghezza, curva, colore, forza, setola. */
const VOCI = 12;
/** «s» porta dalle misure del quadro a quelle della tela, che comincia in (ox, oy). */
function pennellata(q: Float32Array, i: number, D: Uint8ClampedArray, w: number, h: number, s: number, ox: number, oy: number, l0: readonly Setole[]): void {
  const x0 = q[i]! * s - ox, y0 = q[i + 1]! * s - oy, co = q[i + 2]!, si = q[i + 3]!, l = q[i + 4]! * s, m = q[i + 5]! * s, cu = q[i + 6]! / s, r = q[i + 7]!, g = q[i + 8]!, b = q[i + 9]!, forza = q[i + 10]!, { copre, alto } = l0[q[i + 11]! | 0]!, piega = Math.abs(cu) * l * l, ex = Math.abs(co) * l + Math.abs(si) * (m + piega) + 1, ey = Math.abs(si) * l + Math.abs(co) * (m + piega) + 1;
  const xa = Math.max(0, Math.floor(x0 - ex)), xb = Math.min(w - 1, Math.ceil(x0 + ex)), ya = Math.max(0, Math.floor(y0 - ey)), yb = Math.min(h - 1, Math.ceil(y0 + ey)), kl = SU / (2 * l), km = SV / (2 * m), sottile = m < 3;
  for (let y = ya; y <= yb; y++) { const dy = y + 0.5 - y0; let o = (y * w + xa) * 4 - 4; for (let x = xa; x <= xb; x++) {
    o += 4; const dx = x + 0.5 - x0, a = dx * co + dy * si; if (a <= -l || a >= l) continue; const c = dy * co - dx * si - cu * a * a; if (c <= -m || c >= m) continue; const j = (((c + m) * km) | 0) * SU + (((a + l) * kl) | 0); let k = copre[j]! * forza; if (k <= 0.01) continue; if (sottile) { const e = m - (c < 0 ? -c : c); if (e < 1) k *= e; }
    const lu = 1 + (alto[j]! - 0.5) * 0.075; D[o]! += (r * lu - D[o]!) * k; D[o + 1]! += (g * lu - D[o + 1]!) * k; D[o + 2]! += (b * lu - D[o + 2]!) * k;
  } }
}

/** La tavolozza: ombre tinte e mai nere, luci color crema. */
function tinge(D: Uint8ClampedArray, quanto: number): void {
  const ti = quanto / 100, O = new Float32Array(256), Lu = new Float32Array(256), S = new Float32Array(256); for (let i = 0; i < 256; i++) { const y = i / 255; O[i] = (1 - y) ** 2.2 * ti; Lu[i] = y ** 2.4 * ti; S[i] = 1 + 0.24 * ti * (1 - Math.abs(2 * y - 1)); }
  for (let j = 0; j < D.length; j += 4) { const R = D[j]!, G = D[j + 1]!, B = D[j + 2]!, m = 0.299 * R + 0.587 * G + 0.114 * B, y = m | 0, o = O[y]!, l = Lu[y]!, s = S[y]!; D[j] = m + (R - m) * s + o * 15 + l * 3; D[j + 1] = m + (G - m) * s + o * 4 - l; D[j + 2] = m + (B - m) * s + o * 13 - l * 13; D[j + 3] = 255; }
}

/** Pensa il quadro: dove stanno i piani, di che colore sono e quali pennellate servono. */
export function pensa(p: Raster, st: StileDipinto, at: Attenzioni = {}): Dipinto {
  const { w, h, dati: d } = p, n = w * h, u = Math.max(w, h) / LATO_DIPINTO, t = new Float32Array(n), riga = new Float32Array(w), det = st.dettagli / 100, sem = 1 - det;
  const I: Tre = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], L = new Float32Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) { I[0][i] = d[j]!; I[1][i] = d[j + 1]!; I[2][i] = d[j + 2]!; } luce(I, L);
  const S = guidato(I, L, w, h, Math.max(1, Math.round(4 * u)), (12 - 5 * det) ** 2, t, riga) as Tre;
  // Via ciò che è più piccolo del pennello, poi i bordi grandi tornano da soli (Zhang e altri, «rolling guidance»)
  let G: Float32Array = L.slice(); { const r = Math.max(1, Math.round((1.2 + 2.4 * sem) * u)); scatola(G, w, h, r, t, riga); scatola(G, w, h, r, t, riga); }
  const largo = Math.max(2, Math.round(6 * u)); for (let giro = 0; giro < 2; giro++) G = guidato([L], G, w, h, largo, 40, t, riga)[0]!; const M = guidato(I, G, w, h, largo, 40, t, riga) as Tre;
  // Bordi: quanto sono forti, da che parte vanno, quanto sono fitti
  const xx = new Float32Array(n), yy = new Float32Array(n), xy = new Float32Array(n), segni = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xa = x > 0 ? x - 1 : 0, xb = x < w - 1 ? x + 1 : x, ya = (y > 0 ? y - 1 : 0) * w, yb = (y < h - 1 ? y + 1 : y) * w, o = y * w, i = o + x; let a = 0, b = 0, c = 0; for (const q of S) { const e = q[ya + xb]! - q[yb + xa]!, f = q[yb + xb]! - q[ya + xa]!, gx = (e + f + 2 * (q[o + xb]! - q[o + xa]!)) / 8, gy = (f - e + 2 * (q[yb + x]! - q[ya + x]!)) / 8; a += gx * gx; b += gy * gy; c += gx * gy; } xx[i] = a; yy[i] = b; xy[i] = c; segni[i] = Math.min(40, Math.sqrt(a + b)); }
  const fitto = segni.slice(), vicino = segni.slice(); for (let i = 0; i < 2; i++) scatola(fitto, w, h, Math.round(15 * u), t, riga); scatola(vicino, w, h, Math.max(1, Math.round(4 * u)), t, riga);
  // Dove badare: i volti, gli occhi e la bocca più di tutto, e i segni forti in mezzo a una superficie calma (un occhio, un bottone, una scritta)
  const bada = new Float32Array(n); for (let i = 0; i < n; i++) { const raro = vicino[i]! / (fitto[i]! * 2.1 + 3.4) - 1; if (raro > 0) bada[i] = Math.min(0.55, raro * 0.8); }
  for (const v of at.volti ?? []) { const l = v.lato, zone: [number, number, number, number, number][] = [[v.x, v.y + l * 0.05, l * 0.56, l * 0.7, 0.4], [v.x - l * 0.18, v.y - l * 0.1, l * 0.2, l * 0.15, 1], [v.x + l * 0.18, v.y - l * 0.1, l * 0.2, l * 0.15, 1], [v.x, v.y + l * 0.12, l * 0.15, l * 0.14, 0.8], [v.x, v.y + l * 0.3, l * 0.24, l * 0.12, 0.95]]; for (const [cx, cy, a, b, f] of zone) for (let y = Math.max(0, Math.floor(cy - b * 1.3)); y < Math.min(h, cy + b * 1.3); y++) for (let x = Math.max(0, Math.floor(cx - a * 1.3)); x < Math.min(w, cx + a * 1.3); x++) { const q = f * (1 - passa(0.75, 1.3, Math.hypot((x - cx) / a, (y - cy) / b))), i = y * w + x; if (q > bada[i]!) bada[i] = q; } }
  // Dove i segni sono fitti (erba, pelo, foglie) si unisce più volentieri; lo sfondo ancora di più
  const sog = at.soggetto, quieto = (st.sfondo ?? 0) / 100, calma = new Float32Array(n), peso = new Float32Array(n); for (let i = 0; i < n; i++) { const c = sog ? (1 - sog[i]! / 255) * quieto : 0; calma[i] = c; if (c) bada[i]! *= 1 - 0.7 * c; peso[i] = ((1 / (1 + 0.16 * fitto[i]! * (1.4 - det * 0.8))) * (1 + 7 * bada[i]! ** 1.5)) * (1 - 0.75 * c); }
  const { di, quante } = macchie(inLab(M), w, h, (26 + 260 * sem ** 2) * u, peso, bada, (4.2 * u) ** 2); arrotonda(di, w, h, Math.max(1, Math.round(2.8 * u)), 2, bada);
  const LS = luce(S, L), media = new Float64Array(quante * 2), somma = new Float64Array(quante * 4); for (let i = 0; i < n; i++) { const k = di[i]! * 2; media[k]! += LS[i]!; media[k + 1]!++; }
  // In un ciuffo di capelli o tra le foglie la massa è scura e le luci sono poche: il piano prende il colore della massa, le luci le mettono gli accenti
  for (let i = 0; i < n; i++) { const k = di[i]!, j = k * 4, m = media[k * 2]! / media[k * 2 + 1]!, f = LS[i]! > m ? 1 - Math.min(0.72, ((LS[i]! - m) / (m + 30)) * 2.2) : 1; somma[j]! += S[0][i]! * f; somma[j + 1]! += S[1][i]! * f; somma[j + 2]! += S[2][i]! * f; somma[j + 3]! += f; }
  const tinte = new Uint8ClampedArray(quante * 3), F: Tre = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; for (let k = 0; k < quante; k++) for (let c = 0; c < 3; c++) tinte[k * 3 + c] = somma[k * 4 + c]! / (somma[k * 4 + 3]! || 1); for (let i = 0; i < n; i++) { const k = di[i]! * 3; F[0][i] = tinte[k]!; F[1][i] = tinte[k + 1]!; F[2][i] = tinte[k + 2]!; }
  const vw = Math.ceil(w / 2), vh = Math.ceil(h / 2), velo = new Uint8ClampedArray(vw * vh * 3); for (let y = 0, j = 0; y < vh; y++) for (let x = 0; x < vw; x++, j += 3) { const a = y * 2 * w + x * 2, b = Math.min(w - 1, x * 2 + 1) - x * 2, c = (Math.min(h - 1, y * 2 + 1) - y * 2) * w; for (let k = 0; k < 3; k++) { const q = M[k]!; velo[j + k] = (q[a]! + q[a + b]! + q[a + c]! + q[a + b + c]!) / 4; } }
  const D = new Uint8ClampedArray(n * 4); fondo(D, w, h, { w, h, di, tinte, velo, vw, vh }, 1, 0, 0);
  // Da che parte vanno le forme: vicino ai bordi li seguono, altrove una direzione pigra che cambia piano
  const larghe = [xx.slice(), yy.slice(), xy.slice()]; for (const q of larghe) for (let i = 0; i < 2; i++) scatola(q, w, h, Math.round(14 * u), t, riga); for (const q of [xx, yy, xy]) for (let i = 0; i < 2; i++) scatola(q, w, h, Math.max(1, Math.round(3 * u)), t, riga);
  const CO = new Float32Array(n), SI = new Float32Array(n); { const sx = new Float32Array(w), SQ = new Float32Array(1025), CQ = new Float32Array(1025); for (let x = 0; x < w; x++) sx[x] = Math.sin(x / (230 * u) + 1.3); for (let i = 0; i <= 1024; i++) { const v = 0.25 + (1.2 * i) / 1024; SQ[i] = Math.sin(v); CQ[i] = Math.cos(v); }
    for (let y = 0, i = 0; y < h; y++) { const cy = Math.cos(y / (190 * u)) * 512; for (let x = 0; x < w; x++, i++) { const q = (512 + sx[x]! * cy) | 0, sq = SQ[q]!, cq = CQ[q]!, a = xx[i]! + 0.2 * larghe[0]![i]! + 0.5 * sq * sq, b = yy[i]! + 0.2 * larghe[1]![i]! + 0.5 * cq * cq, c = 2 * (xy[i]! + 0.2 * larghe[2]![i]! - 0.5 * sq * cq), d = a - b, r = Math.sqrt(d * d + c * c) || 1e-9, e = d / r; CO[i] = -Math.sqrt(Math.max(0, (1 - e) / 2)) * (c < 0 ? -1 : 1); SI[i] = Math.sqrt(Math.max(0, (1 + e) / 2)); } } }
  // I segni seguono la forma: un puntino chiaro da solo sparisce, una ciocca resta. Dove si bada restano quelli veri
  const V: Tre = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; { const passo = 1.25 * u; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let r = S[0][i]!, g = S[1][i]!, b = S[2][i]!, k = 1; const c = CO[i]! * passo, s = SI[i]! * passo, m = bada[i]! > 0.8 ? 1 : 4; for (const v of [1, -1]) { let px = x + 0.5, py = y + 0.5; for (let q = 1; q <= m; q++) { px += c * v; py += s * v; if (px < 0 || py < 0 || px >= w || py >= h) break; const o = (py | 0) * w + (px | 0), f = 1 - q * 0.17; r += S[0][o]! * f; g += S[1][o]! * f; b += S[2][o]! * f; k += f; } } const e = Math.min(1, Math.max(0, (bada[i]! - 0.45) * 2.4)); V[0][i] = (r / k) * (1 - e) + (0.65 * I[0][i]! + 0.35 * S[0][i]!) * e; V[1][i] = (g / k) * (1 - e) + (0.65 * I[1][i]! + 0.35 * S[1][i]!) * e; V[2][i] = (b / k) * (1 - e) + (0.65 * I[2][i]! + 0.35 * S[2][i]!) * e; } }
  // Pennellate: qualche passata larga dentro i piani, appena più chiara o più scura; poi gli accenti, dove il piano da solo non racconta abbastanza
  const morbida = V.map((c) => { const q = c.slice(); for (let i = 0; i < 2; i++) scatola(q, w, h, Math.max(1, Math.round(3.4 * u)), t, riga); return q; }) as Tre, tess = preparaSetole(), q = new Float32Array(VOCI), pe = st.pennello / 100, gr = 0.6 + pe * 0.9; let colpi = new Float32Array(VOCI * 4096), quanti = 0;
  const passate = [{ r: 15 * gr, C: F, soglia: -1, posto: 1.9, lungo: 4.2, tau: 7, forza: 0.25 + 0.5 * pe, tono: 5 + 9 * pe, bada: 0, trama: 0 }, { r: 8.5 * gr, C: morbida, soglia: 11 - 2 * det, posto: 1.25, lungo: 3.4, tau: 13, forza: 0.88, tono: 3, bada: 0, trama: 0.25 }, { r: 5.2 * gr, C: V, soglia: 12 - 4 * det, posto: 1.15, lungo: 5, tau: 15, forza: 0.9, tono: 0, bada: 0, trama: 1 }, { r: 2.7, C: V, soglia: 15 - 7 * det, posto: 1.15, lungo: 5, tau: 15, forza: 0.9, tono: 0, bada: 0, trama: 1 }, { r: 1.5, C: V, soglia: 19 - 11 * det, posto: 1.2, lungo: 4.5, tau: 15, forza: 0.88, tono: 0, bada: 0, trama: 1 }, { r: 0.95, C: V, soglia: 9, posto: 1.1, lungo: 3.2, tau: 12, forza: 0.92, tono: 0, bada: 0.5, trama: 0 }];
  for (const [k, z] of passate.entries()) {
    if (!k && pe <= 0) continue; const r = z.r * u; if (r < 0.7) continue; const passo = Math.max(1.4, r * z.posto), nx = Math.ceil(w / passo), ny = Math.ceil(h / passo), l: { x: number; y: number; o: number }[] = [], [Cr, Cg, Cb] = z.C, m0 = Math.max(1, Math.round(r * 0.8)), sa = Math.max(1, Math.round(m0 / 2));
    for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
      let x = (cx + 0.1 + 0.8 * caso(cx, cy, 11 + k)) * passo, y = (cy + 0.1 + 0.8 * caso(cx, cy, 31 + k)) * passo; if (x >= w || y >= h) continue;
      if (z.soglia >= 0) {
        const px = x | 0, py = y | 0, qui = py * w + px, at0 = bada[qui]!; if (at0 < z.bada) continue; let e = 0, m = 0, mx = -1, bx = px, by = py, chiaro = 0;
        for (let j = -m0; j <= m0; j += sa) for (let i = -m0; i <= m0; i += sa) { const X = px + i, Y = py + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const o = Y * w + X, a = Cr[o]! - D[o * 4]!, b = Cg[o]! - D[o * 4 + 1]!, c = Cb[o]! - D[o * 4 + 2]!, v = Math.abs(a) + Math.abs(b) + Math.abs(c); chiaro += a + b + c; e += v; m++; if (v > mx) { mx = v; bx = X; by = Y; } }
        const trama = Math.max(0, fitto[qui]! - 2) * (3 - 1.8 * det) * z.trama; let soglia = (z.soglia + trama * (chiaro > 0 ? 1.5 : 1)) * (1 + 1.4 * calma[qui]!); soglia = soglia * (1 - 0.72 * at0) + 1.5 * at0; if (!m || e / m / 3 < soglia) continue; x = bx + 0.5; y = by + 0.5;
      }
      l.push({ x, y, o: caso(cx, cy, 51 + k) });
    }
    l.sort((a, b) => a.o - b.o); const max = r * z.lungo, dl = Math.max(0.8, r * 0.35), TT = z.tau * 3;
    for (const { x, y } of l) {
      const X0 = Math.min(w - 1, x | 0), Y0 = Math.min(h - 1, y | 0), i0 = Y0 * w + X0, r0 = Cr[i0]!, g0 = Cg[i0]!, b0 = Cb[i0]!, c0 = CO[i0]!, s0 = SI[i0]!, corto = r * 0.7, capi: [number, number][] = []; let sr = r0, sg = g0, sb = b0, sn = 1;
      for (const segno of [1, -1]) { let px = x, py = y, c = c0 * segno, s = s0 * segno, f = 0; while (f < max) { const x2 = px + c * dl, y2 = py + s * dl; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) break; const o = (y2 | 0) * w + (x2 | 0); if (Math.abs(Cr[o]! - r0) + Math.abs(Cg[o]! - g0) + Math.abs(Cb[o]! - b0) > TT) break; px = x2; py = y2; sr += Cr[o]!; sg += Cg[o]!; sb += Cb[o]!; sn++; f += dl; let a = CO[o]!, b = SI[o]!; if (a * c + b * s < 0) { a = -a; b = -b; } c = c * 0.5 + a * 0.5; s = s * 0.5 + b * 0.5; const e = 1 / Math.hypot(c, s); c *= e; s *= e; } capi.push(f >= corto ? [px, py] : [x + c0 * corto * segno, y + s0 * corto * segno]); }
      const [[xa, ya], [xb, yb]] = capi as [[number, number], [number, number]], dx = xa - xb, dy = ya - yb, lung = Math.hypot(dx, dy) / 2 || 1, co = dx / 2 / lung, si = dy / 2 / lung, mx = (xa + xb) / 2, my = (ya + yb) / 2, freccia = (y - my) * co - (x - mx) * si, qq = ((x - mx) * co + (y - my) * si) / lung, cu = Math.abs(qq) < 0.75 ? Math.max(-0.35 / lung, Math.min(0.35 / lung, -freccia / (lung * lung * (1 - qq * qq)))) : 0;
      let m = r; for (const v of [1, -1]) for (const f of [0.55, 0.95]) { const X = Math.round(x - si * r * f * v), Y = Math.round(y + co * r * f * v); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const o = Y * w + X; if (Math.abs(Cr[o]! - r0) + Math.abs(Cg[o]! - g0) + Math.abs(Cb[o]! - b0) > TT) { m = Math.min(m, Math.max(r * 0.4, r * f * 0.8)); break; } }
      if (!k && (m < r * 0.6 || lung < r * 1.2 || bada[i0]! > 0.4)) continue; // le passate larghe solo dove c'è posto, mai su un volto
      const tr = (caso(X0, Y0, 71 + k) - 0.5) * 2 * z.tono, alza = cu * lung * lung * 0.5; q[0] = mx + si * alza; q[1] = my - co * alza; q[2] = co; q[3] = si; q[4] = lung + m * 0.5; q[5] = m; q[6] = cu; q[7] = sr / sn + tr; q[8] = sg / sn + tr * 0.94; q[9] = sb / sn + tr * 0.9; q[10] = z.forza; q[11] = Math.floor(caso(X0, Y0, 111 + k) * QUANTE);
      pennellata(q, 0, D, w, h, 1, 0, 0, tess); if ((quanti + 1) * VOCI > colpi.length) { const a = new Float32Array(colpi.length * 2); a.set(colpi); colpi = a; } colpi.set(q, quanti++ * VOCI);
    }
  }
  return { w, h, di: Uint16Array.from(di), tinte, velo, vw, vh, colpi: colpi.slice(0, quanti * VOCI), quanti };
}

/** Stende i piani di colore a una misura qualsiasi, con i confini lisci e netti anche ingranditi. */
function fondo(D: Uint8ClampedArray, W: number, H: number, p: Pick<Dipinto, 'w' | 'h' | 'tinte' | 'velo' | 'vw' | 'vh'> & { di: Int32Array | Uint16Array }, s: number, ox: number, oy: number): void {
  const { w, h, di, tinte, velo, vw, vh } = p, wx = new Float32Array(W * 4), ix = new Int32Array(W), chi = new Int32Array(16), quanto = new Float32Array(16), by = new Float32Array(4), spline = (f: number, a: Float32Array, o: number): void => { const g = 1 - f; a[o] = (g * g * g) / 6; a[o + 1] = (3 * f * f * f - 6 * f * f + 4) / 6; a[o + 2] = (3 * g * g * g - 6 * g * g + 4) / 6; a[o + 3] = (f * f * f) / 6; };
  for (let x = 0; x < W; x++) { const v = (x + ox + 0.5) / s - 0.5, i = Math.floor(v); ix[x] = i; spline(v - i, wx, x * 4); }
  for (let y = 0, j = 0; y < H; y++) {
    const v = (y + oy + 0.5) / s - 0.5, iy = Math.floor(v), righe = [-1, 0, 1, 2].map((q) => Math.min(h - 1, Math.max(0, iy + q)) * w), [r0, r1, r2, r3] = righe as [number, number, number, number], vy = Math.min(vh - 1.001, Math.max(0, (v + 0.5) / 2 - 0.5)), y0 = vy | 0, fy = vy - y0, o0 = y0 * vw, o1 = Math.min(vh - 1, y0 + 1) * vw; spline(v - iy, by, 0);
    for (let x = 0; x < W; x++, j += 4) {
      const i = ix[x]!; let R: number, G: number, B: number;
      {
        const a = i > 0 ? i - 1 : 0, b = i < 0 ? 0 : i >= w ? w - 1 : i, c = i + 1 < w ? i + 1 : w - 1, e = i + 2 < w ? i + 2 : w - 1, k0 = di[r1 + b]!;
        if (di[r0 + a] === k0 && di[r0 + e] === k0 && di[r3 + a] === k0 && di[r3 + e] === k0 && di[r1 + c] === k0 && di[r2 + b] === k0 && di[r2 + c] === k0 && di[r0 + b] === k0 && di[r3 + c] === k0 && di[r1 + a] === k0 && di[r2 + e] === k0) { const k = k0 * 3; R = tinte[k]!; G = tinte[k + 1]!; B = tinte[k + 2]!; } else {
          let m = 0; for (let q = 0; q < 4; q++) { const f = by[q]!, r = righe[q]!; for (let z = 0; z < 4; z++) { const l = di[r + (z === 0 ? a : z === 1 ? b : z === 2 ? c : e)]!, g = f * wx[x * 4 + z]!; let t = 0; while (t < m && chi[t] !== l) t++; if (t === m) { chi[m] = l; quanto[m++] = g; } else quanto[t]! += g; } }
          let p1 = 0, p2 = -1; for (let t = 1; t < m; t++) if (quanto[t]! > quanto[p1]!) { p2 = p1; p1 = t; } else if (p2 < 0 || quanto[t]! > quanto[p2]!) p2 = t;
          const k = chi[p1]! * 3; R = tinte[k]!; G = tinte[k + 1]!; B = tinte[k + 2]!; if (p2 >= 0) { const t = 0.5 + Math.min(0.5, (quanto[p1]! - quanto[p2]!) * s * 0.75); if (t < 1) { const z = chi[p2]! * 3; R = R * t + tinte[z]! * (1 - t); G = G * t + tinte[z + 1]! * (1 - t); B = B * t + tinte[z + 2]! * (1 - t); } }
        }
      }
      const vx = Math.min(vw - 1.001, Math.max(0, ((x + ox + 0.5) / s) / 2 - 0.5)), x0 = vx | 0, fx = vx - x0, x1 = Math.min(vw - 1, x0 + 1), p00 = (1 - fx) * (1 - fy), p10 = fx * (1 - fy), p01 = (1 - fx) * fy, p11 = fx * fy, a00 = (o0 + x0) * 3, a10 = (o0 + x1) * 3, a01 = (o1 + x0) * 3, a11 = (o1 + x1) * 3;
      D[j] = R * 0.88 + 0.12 * (velo[a00]! * p00 + velo[a10]! * p10 + velo[a01]! * p01 + velo[a11]! * p11); D[j + 1] = G * 0.88 + 0.12 * (velo[a00 + 1]! * p00 + velo[a10 + 1]! * p10 + velo[a01 + 1]! * p01 + velo[a11 + 1]! * p11); D[j + 2] = B * 0.88 + 0.12 * (velo[a00 + 2]! * p00 + velo[a10 + 2]! * p10 + velo[a01 + 2]! * p01 + velo[a11 + 2]! * p11); D[j + 3] = 255;
    }
  }
}

/** Il quadro a una misura qualsiasi. «parte» = il pezzo da stendere quando l'intero sarebbe largo W; «colori» = quanto le ombre si tingono (0–100). */
export function stendi(p: Dipinto, W: number, parte: { x: number; y: number; w: number; h: number }, colori: number): Uint8ClampedArray {
  const s = W / p.w, D = new Uint8ClampedArray(parte.w * parte.h * 4), tess = preparaSetole(); fondo(D, parte.w, parte.h, p, s, parte.x, parte.y);
  for (let i = 0; i < p.quanti; i++) pennellata(p.colpi, i * VOCI, D, parte.w, parte.h, s, parte.x, parte.y, tess); tinge(D, colori); return D;
}
