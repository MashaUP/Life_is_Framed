// GIF animate, scritte dall'app senza librerie: colori scelti fotogramma per fotogramma, retino fisso, solo ciò che è cambiato.
// Un file GIF regge 256 colori alla volta: uno serve a dire «qui resta com'era», gli altri 255 si scelgono contando quelli che ci sono davvero.

const TRASPARENTE = 255;
const BAYER = (() => { let m = [[0]]; for (let k = 0; k < 3; k++) { const n = m.length, r = Array.from({ length: n * 2 }, () => Array<number>(n * 2).fill(0)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = m[y]![x]! * 4; r[y]![x] = v; r[y]![x + n] = v + 2; r[y + n]![x] = v + 3; r[y + n]![x + n] = v + 1; } m = r; } return Float32Array.from(m.flat(), (v) => (v + 0.5) / 64 - 0.5); })();

interface Scatola { da: number; a: number; quanti: number; largo: number; asse: 0 | 1 | 2 }

/** I colori che rappresentano meglio i pixel dati: si divide la scatola più larga finché bastano (taglio mediano), poi si sistemano le medie. */
export function scegliColori(px: Uint8ClampedArray, quanti = 255, guarda: (i: number) => boolean = () => true): Uint8Array {
  const conta = new Uint32Array(32768); let tot = 0; const passo = px.length > 1.6e6 ? 3 : 1;
  for (let i = 0; i < px.length; i += 4 * passo) { if (!guarda(i >> 2)) continue; const k = ((px[i]! >> 3) << 10) | ((px[i + 1]! >> 3) << 5) | (px[i + 2]! >> 3); conta[k] = conta[k]! + 1; tot++; }
  if (!tot) return new Uint8Array(3);
  const usati: number[] = []; for (let k = 0; k < 32768; k++) if (conta[k]) usati.push(k);
  const c = (k: number, asse: number): number => (asse === 0 ? k >> 10 : asse === 1 ? (k >> 5) & 31 : k & 31), pesi = [1, 1.2, 0.8] as const;
  const misura = (da: number, a: number): Scatola => { let r: Scatola = { da, a, quanti: 0, largo: -1, asse: 0 }, n = 0; for (let i = da; i < a; i++) n += conta[usati[i]!]!; for (const asse of [0, 1, 2] as const) { let min = 31, max = 0; for (let i = da; i < a; i++) { const v = c(usati[i]!, asse); if (v < min) min = v; if (v > max) max = v; } const l = (max - min) * pesi[asse]; if (l > r.largo) r = { da, a, quanti: n, largo: l, asse }; } return r; };
  const scatole = [misura(0, usati.length)];
  while (scatole.length < quanti) {
    // Prima le scatole larghe e affollate: così il cielo non ruba i colori alle cose piccole, né il contrario
    let q = -1, voto = 0; scatole.forEach((s, i) => { const v = s.a - s.da > 1 ? s.largo * Math.sqrt(s.quanti) : 0; if (v > voto) { voto = v; q = i; } }); if (q < 0) break;
    const s = scatole[q]!, fetta = usati.slice(s.da, s.a).sort((x, y) => c(x, s.asse) - c(y, s.asse)); for (let i = 0; i < fetta.length; i++) usati[s.da + i] = fetta[i]!;
    let somma = 0, taglio = s.da + 1; for (let i = s.da; i < s.a - 1; i++) { somma += conta[usati[i]!]!; if (somma >= s.quanti / 2) { taglio = i + 1; break; } taglio = i + 1; }
    scatole.splice(q, 1, misura(s.da, taglio), misura(taglio, s.a));
  }
  const t = new Uint8Array(scatole.length * 3);
  scatole.forEach((s, i) => { let r = 0, g = 0, b = 0, n = 0; for (let j = s.da; j < s.a; j++) { const k = usati[j]!, m = conta[k]!; r += (c(k, 0) * 8 + 4) * m; g += (c(k, 1) * 8 + 4) * m; b += (c(k, 2) * 8 + 4) * m; n += m; } t[i * 3] = r / n; t[i * 3 + 1] = g / n; t[i * 3 + 2] = b / n; });
  return t;
}

/** Compressione LZW con codici da 9 a 12 bit, nei blocchi da 255 byte che il formato vuole. */
export function comprimiGif(indici: Uint8Array): Uint8Array {
  const FINE = 257, AZZERA = 256; let fuori = new Uint8Array(Math.max(1024, indici.length >> 1)), n = 0, inizio = 0, cassa = 0, pieni = 0, largo = 9, prossimo = 258;
  const byte = (v: number): void => { if (n + 2 > fuori.length) { const x = new Uint8Array(fuori.length * 2); x.set(fuori); fuori = x; } if (n === inizio) n++; fuori[n++] = v; if (n - inizio === 256) { fuori[inizio] = 255; inizio = n; } };
  const scrivi = (codice: number): void => { cassa |= codice << pieni; pieni += largo; while (pieni >= 8) { byte(cassa & 255); cassa >>>= 8; pieni -= 8; } };
  const albero = new Int16Array(4096 * 256); scrivi(AZZERA); if (!indici.length) { scrivi(FINE); } else {
    let ora = indici[0]!;
    for (let i = 1; i < indici.length; i++) {
      const v = indici[i]!, k = (ora << 8) | v, f = albero[k]!; if (f) { ora = f; continue; }
      scrivi(ora); ora = v;
      if (prossimo < 4096) { albero[k] = prossimo; if (prossimo === 1 << largo && largo < 12) largo++; prossimo++; } else { scrivi(AZZERA); albero.fill(0); largo = 9; prossimo = 258; }
    }
    scrivi(ora); if (prossimo === 1 << largo && largo < 12) largo++; scrivi(FINE);
  }
  if (pieni > 0) byte(cassa & 255);
  if (n > inizio) { fuori[inizio] = n - inizio - 1; inizio = n; }
  if (n + 1 > fuori.length) { const x = new Uint8Array(n + 1); x.set(fuori); fuori = x; } fuori[n++] = 0;
  return fuori.slice(0, n);
}

const due = (v: number): number[] => [v & 255, (v >> 8) & 255];

export class ScrittoreGif {
  private readonly pezzi: Uint8Array[] = [];
  private readonly w: number;
  private readonly h: number;
  /** I colori veri di ogni punto l'ultima volta che è stato scritto. */
  private ultimo: Uint8ClampedArray | null = null;
  private sospeso: { dati: Uint8Array; x: number; y: number; w: number; h: number; tavola: Uint8Array; attesa: number } | null = null;
  constructor(w: number, h: number) {
    this.w = w; this.h = h;
    // Intestazione, misure, e l'istruzione per ripetere all'infinito
    this.pezzi.push(Uint8Array.from([...'GIF89a'].map((c) => c.charCodeAt(0)).concat(due(w), due(h), [0x70, 0, 0], [0x21, 0xff, 11], [...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), [3, 1, 0, 0, 0])));
  }
  get byte(): number { return this.pezzi.reduce((s, p) => s + p.length, 0) + (this.sospeso?.dati.length ?? 0); }

  /** Aggiunge un fotogramma che resta visibile per «centesimi» di secondo. Se non è cambiato niente, si allunga quello di prima. */
  aggiungi(px: Uint8ClampedArray, centesimi: number): void {
    const { w, h } = this, u = this.ultimo; let x0 = w, y0 = h, x1 = -1, y1 = -1; const nuovo = new Uint8Array(w * h);
    if (!u) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; nuovo.fill(1); } else for (let y = 0, i = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4, p++) { if (Math.abs(px[i]! - u[i]!) > 3 || Math.abs(px[i + 1]! - u[i + 1]!) > 3 || Math.abs(px[i + 2]! - u[i + 2]!) > 3) { nuovo[p] = 1; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    if (x1 < 0) { if (this.sospeso) this.sospeso.attesa += centesimi; return; }
    this.versa();
    const tavola = scegliColori(px, 255, (p) => nuovo[p] === 1), n = tavola.length / 3, trova = new Int16Array(32768).fill(-1), W = x1 - x0 + 1, H = y1 - y0 + 1, indici = new Uint8Array(W * H);
    const vicino = (r: number, g: number, b: number): number => { let m = Infinity, q = 0; for (let i = 0, j = 0; i < n; i++, j += 3) { const dr = r - tavola[j]!, dg = g - tavola[j + 1]!, db = b - tavola[j + 2]!, d = dr * dr * 2 + dg * dg * 3 + db * db; if (d < m) { m = d; q = i; } } return q; };
    for (let y = y0, o = 0; y <= y1; y++) for (let x = x0; x <= x1; x++, o++) {
      const p = y * w + x; if (!nuovo[p]) { indici[o] = TRASPARENTE; continue; }
      const i = p * 4, d = BAYER[(y & 7) * 8 + (x & 7)]! * 9, r = Math.max(0, Math.min(255, px[i]! + d)), g = Math.max(0, Math.min(255, px[i + 1]! + d)), b = Math.max(0, Math.min(255, px[i + 2]! + d)), k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      let v = trova[k]!; if (v < 0) { v = vicino((r & 248) + 4, (g & 248) + 4, (b & 248) + 4); trova[k] = v; } indici[o] = v;
    }
    if (!u) this.ultimo = new Uint8ClampedArray(px); else for (let p = 0, i = 0; p < nuovo.length; p++, i += 4) if (nuovo[p]) { u[i] = px[i]!; u[i + 1] = px[i + 1]!; u[i + 2] = px[i + 2]!; }
    const piena = new Uint8Array(768); piena.set(tavola); this.sospeso = { dati: comprimiGif(indici), x: x0, y: y0, w: W, h: H, tavola: piena, attesa: centesimi };
  }
  private versa(): void { const s = this.sospeso; if (!s) return; this.pezzi.push(Uint8Array.from([0x21, 0xf9, 4, (1 << 2) | 1, ...due(Math.min(65535, Math.max(2, Math.round(s.attesa)))), TRASPARENTE, 0, 0x2c, ...due(s.x), ...due(s.y), ...due(s.w), ...due(s.h), 0x87]), s.tavola, Uint8Array.of(8), s.dati); this.sospeso = null; }
  fine(): Uint8Array[] { this.versa(); this.pezzi.push(Uint8Array.of(0x3b)); return this.pezzi; }
}
