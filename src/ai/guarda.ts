// Dai numeri dei modelli alle cose nella foto. Funzioni pure, senza browser: si provano in tests/unita.
import { riduci, type Pixel } from '../maschere/guidata.ts';
import type { Rett } from '../nucleo/tipi.ts';
import { COSE, daCoco, daImagenet, type Cosa } from './cose.ts';

export interface Ipotesi { cosa: Cosa; punti: number }
/** Una cosa vista nella foto. «riquadro» è normalizzato: 0–1 su tutti e due i lati. */
export interface Trovato extends Ipotesi { riquadro: Rett; /** Il nome che le ha dato la persona in un'altra foto. */ suo?: string }

const ADDENDO = (v: number, min: number, max: number): number => (v < min ? min : v > max ? max : v);

/** Prepara l'immagine per una rete: canali separati, (valore − media) × scala. Con «intera» le proporzioni restano e il bordo avanzato resta a zero; altrimenti si adatta al quadrato. */
export function quadro(p0: Pixel, lato: number, media: number, scala: number, intera: boolean): { t: Float32Array; kx: number; ky: number } {
  const p = riduci(p0, lato * 2), k = lato / Math.max(p.w, p.h), w = intera ? Math.max(1, Math.round(p.w * k)) : lato, h = intera ? Math.max(1, Math.round(p.h * k)) : lato, t = new Float32Array(3 * lato * lato), n = lato * lato;
  for (let y = 0; y < h; y++) {
    const v = ADDENDO(((y + 0.5) * p.h) / h - 0.5, 0, p.h - 1), y0 = Math.floor(v), y1 = Math.min(p.h - 1, y0 + 1), fy = v - y0;
    for (let x = 0; x < w; x++) {
      const z = ADDENDO(((x + 0.5) * p.w) / w - 0.5, 0, p.w - 1), x0 = Math.floor(z), x1 = Math.min(p.w - 1, x0 + 1), fx = z - x0, a = (y0 * p.w + x0) * 4, b = (y0 * p.w + x1) * 4, c = (y1 * p.w + x0) * 4, d = (y1 * p.w + x1) * 4;
      for (let i = 0; i < 3; i++) t[i * n + y * lato + x] = ((p.dati[a + i]! * (1 - fx) + p.dati[b + i]! * fx) * (1 - fy) + (p.dati[c + i]! * (1 - fx) + p.dati[d + i]! * fx) * fy - media) * scala;
    }
  }
  return { t, kx: lato / w, ky: lato / h };
}

export const comuni = (a: Rett, b: Rett): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const area = (r: Rett): number => r.w * r.h;
/** Quanto due riquadri sono la stessa zona: 1 = identici. */
export const uguali = (a: Rett, b: Rett): number => { const c = comuni(a, b); return c / (area(a) + area(b) - c || 1); };

/** Uscite di EfficientDet-Lite → riquadri nella foto. Le ancore sono quelle dell'architettura: 5 livelli, 3 scale, 3 proporzioni. */
export function decifra(riquadri: Float32Array, punti: Float32Array, classi: Int32Array, lato: number, kx: number, ky: number, soglia = 0.3): Trovato[] {
  const g: Trovato[] = [];
  let i = 0;
  for (const passo of [8, 16, 32, 64, 128]) {
    const n = Math.ceil(lato / passo), s = 1 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let o = 0; o < 3; o++) for (const a of [1, 2, 0.5]) {
      const j = i++;
      if (punti[j]! < soglia) continue;
      const cosa = daCoco(classi[j]!); if (!cosa) continue;
      const b = 3 * s * 2 ** (o / 3), ah = b / Math.sqrt(a), aw = b * Math.sqrt(a), cy = riquadri[j * 4]! * ah + (y + 0.5) * s, cx = riquadri[j * 4 + 1]! * aw + (x + 0.5) * s, h = Math.exp(riquadri[j * 4 + 2]!) * ah, w = Math.exp(riquadri[j * 4 + 3]!) * aw;
      const x0 = ADDENDO((cx - w / 2) * kx, 0, 1), y0 = ADDENDO((cy - h / 2) * ky, 0, 1), x1 = ADDENDO((cx + w / 2) * kx, 0, 1), y1 = ADDENDO((cy + h / 2) * ky, 0, 1);
      if (x1 - x0 > 0.012 && y1 - y0 > 0.012) g.push({ cosa, punti: punti[j]!, riquadro: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
    }
  }
  return senzaDoppioni(g);
}

/** Tiene il riquadro più sicuro quando più riquadri indicano la stessa cosa. */
export function senzaDoppioni(g: readonly Trovato[]): Trovato[] {
  const t: Trovato[] = [];
  for (const c of [...g].sort((a, b) => b.punti - a.punti)) if (!t.some((x) => uguali(x.riquadro, c.riquadro) > (x.cosa === c.cosa ? 0.45 : 0.72) || (x.cosa === c.cosa && comuni(x.riquadro, c.riquadro) > 0.6 * Math.min(area(x.riquadro), area(c.riquadro))))) t.push(c);
  return t;
}

/** Uscite di MobileNet → ipotesi: le razze di cane diventano «cane», le tazze «tazza», e i punteggi si sommano. */
export function ipotesi(cose: ArrayLike<number>): Ipotesi[] {
  const m = new Map<Cosa, number>();
  for (let i = 1; i < cose.length; i++) { const c = daImagenet(i); if (c && cose[i]! > 0.004) m.set(c, (m.get(c) ?? 0) + cose[i]!); }
  return [...m].map(([cosa, punti]) => ({ cosa, punti })).sort((a, b) => b.punti - a.punti);
}

/** Il primo modello conosce dieci animali soli, e a un procione dice «gatto». Se il secondo, che ne conosce centinaia, non è d'accordo per niente, si resta sul vago: «Animale» è sempre vero.
 *  Misurato su 365 foto di animali: 26 nomi sbagliati su 39 diventano «Animale», e uno solo dei 326 giusti si perde. Cavalli, pecore e mucche il secondo li conosce poco, le giraffe per niente.
 *  Se invece il secondo guarda altro (il cuscino sotto al gatto, la palla del cane) non sta dicendo niente sull'animale: vale il primo. */
const SICURO: Readonly<Record<string, number>> = { cavallo: 0.75, pecora: 0.75, mucca: 0.75, giraffa: 0 };
function incerto(d: Trovato, viste: readonly Ipotesi[]): Trovato { const altro = viste[0]; if (altro && altro.cosa.categoria !== 'animale' && altro.punti > 0.3) return d; const suo = viste.find((x) => x.cosa === d.cosa)?.punti ?? 0; return suo < 0.1 && d.punti < (SICURO[d.cosa.chiave] ?? 0.9) ? { ...d, cosa: COSE.get('animale')! } : d; }

/** Mette d'accordo i due modelli: uno sa dov'è la cosa, l'altro conosce più nomi. Le persone restano «qualcuno»: di loro non si deduce nient'altro. */
export function decidi(d: Trovato, viste: readonly Ipotesi[]): Trovato {
  const v = viste[0]; if (d.cosa.categoria === 'persona') return d;
  if (v?.cosa === d.cosa) return { ...d, punti: Math.max(d.punti, Math.min(0.99, v.punti)) };
  if (d.cosa.categoria === 'animale') return v?.cosa.categoria === 'animale' && v.punti > 0.4 && v.punti > d.punti * 0.8 ? { ...d, cosa: v.cosa, punti: v.punti } : incerto(d, viste);
  if (!v || v.cosa.categoria === 'persona' || v.cosa.categoria === 'luogo') return d;
  // Un tavolo che riempie la foto resta un tavolo: il secondo modello direbbe il nome di ciò che ci sta sopra
  if (area(d.riquadro) > 0.6 && d.cosa.peso < 0.8) return d;
  return v.punti > 0.55 && v.punti > d.punti * 0.8 ? { ...d, cosa: v.cosa, punti: v.punti } : d;
}

/** Quanto una cosa merita di essere il soggetto: sicura, grande abbastanza, non sullo sfondo. */
export function valore(t: Trovato): number {
  const a = area(t.riquadro), c = 1 - Math.hypot(t.riquadro.x + t.riquadro.w / 2 - 0.5, t.riquadro.y + t.riquadro.h / 2 - 0.5) * 0.7;
  return t.punti * t.cosa.peso * (0.25 + Math.sqrt(a)) * c * (a > 0.86 ? 0.7 : 1) * (a < 0.004 ? 0.4 : 1);
}

/** Sceglie i soggetti della scena: i migliori, senza due contorni nello stesso posto. */
export function scegli(tutti: readonly Trovato[], quanti: number): Trovato[] {
  const s: Trovato[] = [];
  for (const t of [...tutti].sort((a, b) => valore(b) - valore(a))) {
    if (s.length >= quanti) break;
    if (!s.some((x) => comuni(x.riquadro, t.riquadro) / Math.min(area(x.riquadro), area(t.riquadro)) > 0.62)) s.push(t);
  }
  return s;
}
