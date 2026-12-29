// Un foglio di adesivi da stampare e ritagliare: i pezzi in fila, ognuno con il suo bordo bianco e la linea dove passano le forbici.
import { creaTela, type Pennello, type Tela } from '../disegno/tela.ts';
import { inBlob } from '../dati/risorse.ts';
import { creaPdf, type PaginaPdf } from './pdf.ts';
import { FOGLI, inPixel } from './stampa.ts';

export interface Pezzo { chiave: string; /** Larghezza diviso altezza, senza il bordo. */ rapporto: number }
/** Millimetri dall'angolo in alto a sinistra del foglio: il disegno, senza il suo bordo. */
export interface Messo { chiave: string; foglio: number; x: number; y: number; w: number; h: number }
export interface OpzioniAdesivi { foglio: 'a4' | 'lettera'; /** Il lato lungo di ogni adesivo, in millimetri. */ lato: number; copie: number; /** Aggiunge copie finché c'è carta. */ riempi: boolean; linea: boolean }
/** Millimetri: il bordo bianco attorno al disegno, il margine che le stampanti non toccano, l'aria per le forbici. */
export const BORDO = 2.5, MARGINE = 8, ARIA = 2.5, MASSIMO = 12;
/** Quanto la carta scura esce dai tratti di gesso, dentro il bordo bianco. */
const SOTTO = 1.3;

function inFila(l: readonly Pezzo[], quante: ReadonlyMap<string, number>, o: Pick<OpzioniAdesivi, 'foglio' | 'lato'>): { messi: Messo[]; fogli: number } {
  const [W, H] = FOGLI[o.foglio].mm, dentro = W - 2 * MARGINE, alto = H - 2 * MARGINE, tutto = 2 * BORDO + ARIA;
  const pezzi = l.flatMap((p) => { const k = Math.min(1, (dentro - tutto) / (p.rapporto >= 1 ? o.lato : o.lato * p.rapporto), (alto - tutto) / (p.rapporto >= 1 ? o.lato / p.rapporto : o.lato)), w = (p.rapporto >= 1 ? o.lato : o.lato * p.rapporto) * k, h = (p.rapporto >= 1 ? o.lato / p.rapporto : o.lato) * k; return Array.from({ length: quante.get(p.chiave) ?? 0 }, () => ({ chiave: p.chiave, w, h })); }).sort((a, b) => b.h - a.h || a.chiave.localeCompare(b.chiave));
  const messi: Messo[] = []; let foglio = 0, x = 0, y = 0, fila = 0;
  for (const p of pezzi) {
    if (x > 0 && x + p.w + tutto > dentro + 0.01) { x = 0; y += fila; fila = 0; } if (y > 0 && y + p.h + tutto > alto + 0.01) { foglio++; x = 0; y = 0; fila = 0; }
    messi.push({ chiave: p.chiave, foglio, x: MARGINE + x + BORDO + ARIA / 2, y: MARGINE + y + BORDO + ARIA / 2, w: p.w, h: p.h }); x += p.w + tutto; fila = Math.max(fila, p.h + tutto);
  }
  return { messi, fogli: messi.length ? foglio + 1 : 0 };
}
/** Le file tengono insieme pezzi di altezza simile, così resta meno carta bianca. Con «riempi» si aggiunge una copia alla volta, a turno, finché serve un foglio in più. */
export function disponiAdesivi(l: readonly Pezzo[], o: Omit<OpzioniAdesivi, 'linea'>): { messi: Messo[]; fogli: number } {
  const quante = new Map(l.map((p) => [p.chiave, o.riempi ? 1 : o.copie])); let r = inFila(l, quante, o); if (!o.riempi || !l.length) return r;
  const vivi = new Set(quante.keys()); for (let giro = 0; giro < 400 && vivi.size; giro++) for (const k of [...vivi]) { quante.set(k, quante.get(k)! + 1); const n = inFila(l, quante, o); if (n.fogli > r.fogli) { quante.set(k, quante.get(k)! - 1); vivi.delete(k); } else r = n; }
  return r;
}

/** Toglie il vuoto trasparente attorno al disegno. */
export function rifila(t: Tela): Tela {
  const k = Math.min(1, 500 / Math.max(t.width, t.height)), { tela, g } = creaTela(t.width * k, t.height * k); g.drawImage(t, 0, 0, tela.width, tela.height); const w = tela.width, h = tela.height, d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  tela.width = 0; if (x1 < 0) return t; const a = Math.max(0, (x0 - 1) / k), b = Math.max(0, (y0 - 1) / k), c = Math.min(t.width, (x1 + 2) / k), e = Math.min(t.height, (y1 + 2) / k), n = creaTela(c - a, e - b); n.g.drawImage(t, -a, -b); return n.tela;
}
/** La sagoma senza buchi, piccola: dentro un braccio piegato non passano le forbici. */
function piena(t: Tela): Tela {
  const k = Math.min(1, 320 / Math.max(t.width, t.height)), { tela, g } = creaTela(t.width * k + 2, t.height * k + 2), w = tela.width, h = tela.height; g.drawImage(t, 1, 1, w - 2, h - 2); const d = g.getImageData(0, 0, w, h), p = d.data, fuori = new Uint8Array(w * h), coda: number[] = [];
  const entra = (i: number): void => { if (!fuori[i] && p[i * 4 + 3]! < 90) { fuori[i] = 1; coda.push(i); } }; for (let x = 0; x < w; x++) { entra(x); entra((h - 1) * w + x); } for (let y = 0; y < h; y++) { entra(y * w); entra(y * w + w - 1); }
  while (coda.length) { const i = coda.pop()!, x = i % w; if (x) entra(i - 1); if (x < w - 1) entra(i + 1); if (i >= w) entra(i - w); if (i < w * (h - 1)) entra(i + w); }
  for (let i = 0; i < w * h; i++) if (!fuori[i]) p[i * 4 + 3] = 255; g.putImageData(d, 0, 0); return tela;
}
function tinta(sagoma: Tela, w: number, h: number, r: number, bordo: number, colore: string): Tela {
  const { tela, g } = creaTela(w + 2 * bordo, h + 2 * bordo), n = Math.max(24, Math.round(r * 2)); g.imageSmoothingQuality = 'high'; for (let i = 0; i < n; i++) g.drawImage(sagoma, bordo + Math.cos((i / n) * 2 * Math.PI) * r, bordo + Math.sin((i / n) * 2 * Math.PI) * r, w, h); g.drawImage(sagoma, bordo, bordo, w, h);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = colore; g.fillRect(0, 0, tela.width, tela.height); return tela;
}
/** Un disegno a gesso sulla carta bianca non si vedrebbe: chiaro dappertutto, senza ombre. Una foto, anche di un gatto bianco, non è così. */
function gesso(t: Tela): boolean {
  const k = Math.min(1, 80 / Math.max(t.width, t.height)), { tela, g } = creaTela(Math.max(4, t.width * k), Math.max(4, t.height * k)); g.drawImage(t, 0, 0, tela.width, tela.height); const d = g.getImageData(0, 0, tela.width, tela.height).data; tela.width = 0; let n = 0, s = 0, q = 0;
  for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]! / 255; if (a < 0.4) continue; const v = (0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!) / 255; n += a; s += v * a; q += v * v * a; }
  const m = s / Math.max(1e-6, n); return m > 0.82 && Math.sqrt(Math.max(0, q / Math.max(1e-6, n) - m * m)) < 0.1;
}
/** Un adesivo pronto: linea di taglio, bordo bianco, sotto il gesso la carta scura, disegno. «mm» sono i pixel per millimetro. */
function adesivo(t: Tela, w: number, h: number, mm: number, linea: boolean): { tela: Tela; bordo: number } {
  const r = BORDO * mm, tratto = Math.max(1, 0.25 * mm), bordo = Math.ceil(r + tratto + 2), s = piena(t), { tela, g } = creaTela(w + 2 * bordo, h + 2 * bordo), posa = (x: Tela): void => { g.drawImage(x, 0, 0); x.width = 0; };
  if (linea) posa(tinta(s, w, h, r + tratto, bordo, '#8b91a3')); posa(tinta(s, w, h, r, bordo, '#ffffff')); if (gesso(t)) posa(tinta(s, w, h, SOTTO * mm, bordo, '#2b3353')); s.width = 0; g.imageSmoothingQuality = 'high'; g.drawImage(t, bordo, bordo, w, h); return { tela, bordo };
}
export function disegnaFoglio(messi: readonly Messo[], quale: number, pezzi: ReadonlyMap<string, Tela>, o: Pick<OpzioniAdesivi, 'foglio' | 'linea'>, punti: number, tela?: Tela): Tela {
  const [W, H] = FOGLI[o.foglio].mm, mm = punti / 25.4, r = tela ?? creaTela(1, 1).tela; r.width = inPixel(W, punti); r.height = inPixel(H, punti); const g = r.getContext('2d') as Pennello, fatti = new Map<string, { tela: Tela; bordo: number }>(); g.fillStyle = '#ffffff'; g.fillRect(0, 0, r.width, r.height);
  for (const m of messi) { if (m.foglio !== quale) continue; const t = pezzi.get(m.chiave); if (!t) continue; let a = fatti.get(m.chiave); if (!a) fatti.set(m.chiave, a = adesivo(t, m.w * mm, m.h * mm, mm, o.linea)); g.drawImage(a.tela, Math.round(m.x * mm - a.bordo), Math.round(m.y * mm - a.bordo)); }
  for (const a of fatti.values()) a.tela.width = 0; return r;
}
/** Il PDF a grandezza naturale: 300 punti per pollice, un'immagine per foglio. */
export async function pdfAdesivi(messi: readonly Messo[], fogli: number, pezzi: ReadonlyMap<string, Tela>, o: OpzioniAdesivi, titolo: string, avanti: (n: number) => void = () => {}): Promise<Blob> {
  const [w, h] = FOGLI[o.foglio].mm, l: PaginaPdf[] = []; for (let i = 0; i < fogli; i++) { avanti(i); const t = disegnaFoglio(messi, i, pezzi, o, 300), b = await inBlob(t, 'image/jpeg', 0.94); l.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: t.width, h: t.height, foglio: { w, h } }); t.width = 0; }
  return new Blob(creaPdf(l, titolo) as BlobPart[], { type: 'application/pdf' });
}
