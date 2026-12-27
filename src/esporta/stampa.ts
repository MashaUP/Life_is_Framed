// Stampare: fogli veri, punti per pollice, margine. I millimetri del foglio diventano pixel, e il file dice a chi lo stampa quanto è grande.
import { crc32 } from '../dati/zip.ts';
import type { Foglio, Pagina, ProfiloEsportazione, Stampa } from '../nucleo/tipi.ts';

/** Larghezza e altezza in millimetri, con il foglio in piedi. */
export const FOGLI: Record<Foglio, { nome: string; mm: readonly [number, number] }> = {
  a4: { nome: 'A4', mm: [210, 297] }, a3: { nome: 'A3', mm: [297, 420] }, a5: { nome: 'A5', mm: [148, 210] }, lettera: { nome: 'Lettera USA', mm: [215.9, 279.4] },
  foto10: { nome: 'Foto 10 × 15 cm', mm: [100, 150] }, foto13: { nome: 'Foto 13 × 18 cm', mm: [130, 180] }, foto20: { nome: 'Foto 20 × 30 cm', mm: [200, 300] }, quadrata: { nome: 'Foto 15 × 15 cm', mm: [150, 150] }, fumetto: { nome: 'Albo a fumetti 17 × 26 cm', mm: [170, 260] },
};
export const PUNTI = [150, 200, 300] as const;
export const STAMPA: Stampa = { foglio: 'a4', punti: 300, margine: 5 };
export const inPixel = (mm: number, punti: number): number => Math.round((mm / 25.4) * punti);

/** Il foglio girato come la pagina: in piedi o coricato. Millimetri. */
export function foglioPer(f: Foglio, p: Pick<Pagina, 'w' | 'h'>): { w: number; h: number } { const [a, b] = FOGLI[f].mm; return p.w > p.h ? { w: b, h: a } : { w: a, h: b }; }
/** Le misure in pixel di un formato da stampa, per questa pagina. Gli altri formati restano come sono. */
export function perStampa<T extends Pick<ProfiloEsportazione, 'w' | 'h' | 'stampa'>>(prof: T, p: Pick<Pagina, 'w' | 'h'>): T { if (!prof.stampa) return prof; const { w, h } = foglioPer(prof.stampa.foglio, p), k = prof.stampa.punti; return { ...prof, w: inPixel(w, k), h: inPixel(h, k) }; }
/** Il margine in pixel; non mangia mai più di un quarto del lato corto. */
export const bordoDi = (o: Pick<ProfiloEsportazione, 'w' | 'h' | 'stampa'>): number => (o.stampa ? Math.min(inPixel(o.stampa.margine, o.stampa.punti), Math.floor(Math.min(o.w, o.h) / 4)) : 0);

/** Scrive nel file i punti per pollice, così chi lo stampa a grandezza naturale ottiene i centimetri scelti. I pixel non cambiano. */
export async function scriviPunti(b: Blob, punti: number): Promise<Blob> {
  const d = new Uint8Array(await b.arrayBuffer()), due = (n: number): number[] => [n >> 8, n & 255];
  if (d[0] === 0xff && d[1] === 0xd8) {
    if (d[2] === 0xff && d[3] === 0xe0 && d[6] === 0x4a && d[7] === 0x46) { d.set([1, ...due(punti), ...due(punti)], 13); return new Blob([d], { type: b.type }); }
    return new Blob([d.subarray(0, 2), new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 2, 1, ...due(punti), ...due(punti), 0, 0]), d.subarray(2)], { type: b.type });
  }
  if (d[0] === 0x89 && d[1] === 0x50) {
    const fine = 33, c = new Uint8Array(21), v = new DataView(c.buffer), metro = Math.round(punti / 0.0254); v.setUint32(0, 9); c.set([0x70, 0x48, 0x59, 0x73], 4); v.setUint32(8, metro); v.setUint32(12, metro); c[16] = 1; v.setUint32(17, crc32(c.subarray(4, 17)));
    return new Blob([d.subarray(0, fine), c, d.subarray(fine)], { type: b.type });
  }
  return b;
}
