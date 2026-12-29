// Preset fotografici: insiemi di regolazioni che danno subito un'atmosfera. Restano tutti modificabili e reversibili.
import type { Regolazioni } from '../nucleo/tipi.ts';
import { regolazioniBase } from '../nucleo/valori.ts';

/** Viraggio: tinge ombre e luci in modo diverso. */
export interface Filtro { id: string; nome: string; ombre: string; ombreForza: number; luci: string; luciForza: number; saturazione: number }

export const FILTRI: readonly Filtro[] = [
  { id: 'autunno', nome: 'Autunno', ombre: '#27406b', ombreForza: 0.34, luci: '#ffc487', luciForza: 0.3, saturazione: -8 },
  { id: 'dorata', nome: 'Ora dorata', ombre: '#5a2f3c', ombreForza: 0.3, luci: '#ffb45e', luciForza: 0.46, saturazione: 6 },
  { id: 'blu', nome: 'Memorie blu', ombre: '#1c2f78', ombreForza: 0.5, luci: '#b9c9ff', luciForza: 0.3, saturazione: -22 },
  { id: 'sogno', nome: 'Sogno', ombre: '#6a4a86', ombreForza: 0.3, luci: '#ffd3dc', luciForza: 0.34, saturazione: -6 },
  { id: 'vintage', nome: 'Vintage', ombre: '#3b4a3c', ombreForza: 0.34, luci: '#f2d9a4', luciForza: 0.4, saturazione: -26 },
  { id: 'tempesta', nome: 'Tempesta', ombre: '#16283a', ombreForza: 0.46, luci: '#c4d3d8', luciForza: 0.28, saturazione: -38 },
  { id: 'notte', nome: 'Notte', ombre: '#0a1240', ombreForza: 0.62, luci: '#93a8ff', luciForza: 0.32, saturazione: -30 },
  { id: 'sottobosco', nome: 'Sottobosco', ombre: '#0c1a14', ombreForza: 0.5, luci: '#e9dca0', luciForza: 0.22, saturazione: 4 },
  { id: 'camera-oscura', nome: 'Camera oscura', ombre: '#2c0508', ombreForza: 0.7, luci: '#ff7a5c', luciForza: 0.55, saturazione: -60 },
  { id: 'grigio', nome: 'Bianco e nero', ombre: '#14151c', ombreForza: 0.1, luci: '#fffaf0', luciForza: 0.08, saturazione: -100 },
];
export const filtro = (id: string | null): Filtro | undefined => FILTRI.find((f) => f.id === id);

export interface Preset { id: string; nome: string; descrizione: string; valori: Partial<Regolazioni> }

export const PRESET: readonly Preset[] = [
  { id: 'originale', nome: 'Originale', descrizione: 'La foto com’è.', valori: { quadro: 0 } },
  { id: 'autunno', nome: 'Autunno', descrizione: 'Ombre blu, luce calda, contrasto morbido: l’atmosfera da avventura narrativa.', valori: { filtro: 'autunno', filtroForza: 90, neri: 14, contrasto: -4, luci: -10, bloom: 24, dipinto: 18, vignetta: 20, grana: 8 } },
  { id: 'dipinto', nome: 'Dipinto a mano', descrizione: 'Pennellate al posto dei dettagli: la foto sembra lo sfondo di un gioco illustrato.', valori: { quadro: 100, filtro: 'autunno', filtroForza: 45, contrasto: 4, saturazione: 6, bloom: 14 } },
  { id: 'dorata', nome: 'Ora dorata', descrizione: 'Il sole basso di fine giornata.', valori: { filtro: 'dorata', filtroForza: 92, temperatura: 26, esposizione: 4, neri: 10, bloom: 38, morbido: 14, vignetta: 18 } },
  { id: 'blu', nome: 'Memorie blu', descrizione: 'Freddo e lontano, come un ricordo.', valori: { filtro: 'blu', filtroForza: 95, temperatura: -16, neri: 18, contrasto: -8, vignetta: 28, grana: 12 } },
  { id: 'schizzi', nome: 'Quaderno di schizzi', descrizione: 'Disegno a matita su carta.', valori: { matita: 100, contrasto: 10 } },
  { id: 'sogno', nome: 'Sogno', descrizione: 'Rosa, soffice, un po’ fuori fuoco.', valori: { filtro: 'sogno', filtroForza: 90, neri: 22, morbido: 46, bloom: 40, contrasto: -14, esposizione: 6 } },
  { id: 'vintage', nome: 'Vintage', descrizione: 'Pellicola lasciata al sole.', valori: { filtro: 'vintage', filtroForza: 95, neri: 26, contrasto: -10, grana: 26, vignetta: 24, aberrazione: 12 } },
  { id: 'tempesta', nome: 'Tempesta', descrizione: 'Cielo scuro e colori spenti.', valori: { filtro: 'tempesta', filtroForza: 95, esposizione: -10, contrasto: 14, ombre: -10, vignetta: 34, grana: 10 } },
  { id: 'accesi', nome: 'Colori accesi', descrizione: 'Rossi, gialli e turchesi pieni, come sotto il sole di mezzogiorno.', valori: { saturazione: 34, contrasto: 20, luci: -14, ombre: -6, temperatura: 4, vignetta: 10 } },
  { id: 'sottobosco', nome: 'Sottobosco', descrizione: 'Verdi scuri e ombre fonde: la luce passa solo tra i rami.', valori: { filtro: 'sottobosco', filtroForza: 85, esposizione: -14, contrasto: 26, ombre: -34, luci: 8, saturazione: 6, vignetta: 38 } },
  { id: 'notte', nome: 'Notte', descrizione: 'Trasforma il giorno in una notte di luna.', valori: { filtro: 'notte', filtroForza: 100, esposizione: -38, contrasto: 10, bloom: 26, vignetta: 46, grana: 16 } },
  { id: 'camera-oscura', nome: 'Camera oscura', descrizione: 'La luce rossa dello sviluppo.', valori: { filtro: 'camera-oscura', filtroForza: 100, contrasto: 16, esposizione: -8, vignetta: 50, grana: 22 } },
  { id: 'grigio', nome: 'Bianco e nero', descrizione: 'Contrasto pieno, grana fine.', valori: { filtro: 'grigio', filtroForza: 100, contrasto: 18, grana: 18, vignetta: 16 } },
];

/** Applica un'atmosfera senza toccare il punto di fuoco né la «Foto dipinta», se l'atmosfera non ne parla; a metà forza fa metà effetto. */
export function conPreset(r: Regolazioni, v: Partial<Regolazioni>, forza = 100): Regolazioni {
  const k = forza / 100, n: Record<string, unknown> = { ...regolazioniBase(), sfocatura: r.sfocatura, sfocaturaModo: r.sfocaturaModo, fuocoX: r.fuocoX, fuocoY: r.fuocoY, fuocoRaggio: r.fuocoRaggio, fuocoSfuma: r.fuocoSfuma, fuocoSoggetti: r.fuocoSoggetti, quadro: r.quadro ?? 0, quadroDettagli: r.quadroDettagli ?? 50, quadroPennello: r.quadroPennello ?? 50, quadroTinta: r.quadroTinta ?? 60, quadroSfondo: r.quadroSfondo ?? 0 };
  for (const [q, x] of Object.entries(v)) if (q !== 'fuocoSoggetti') n[q] = typeof x === 'number' && !/^(fuoco|quadro.)/.test(q) ? Math.round(x * k) : x;
  return n as unknown as Regolazioni;
}
/** Quale atmosfera pronta c'è sotto queste regolazioni, e con quanta forza. Si riconosce anche se poi si è ritoccato qualcosa: basta che ne resti la parte più grossa. */
export function presetDi(r: Regolazioni): { id: string; forza: number; valori: (da: Regolazioni) => Regolazioni } | null {
  let meglio: { id: string; forza: number; punti: number; v: Partial<Regolazioni> } | null = null;
  for (const p of PRESET) {
    const numeri = Object.entries(p.valori).filter((x): x is [string, number] => typeof x[1] === 'number' && x[1] !== 0 && !/^(fuoco|quadro.|filtroForza)/.test(x[0])), filtro = p.valori.filtro ?? null; if (numeri.length + (filtro ? 1 : 0) < 2 || (filtro && r.filtro !== filtro)) continue;
    const [guida, quanto] = numeri.reduce((a, b) => (Math.abs(b[1]) > Math.abs(a[1]) ? b : a), numeri[0] ?? ['', 1]), stimata = guida ? Math.round(((r[guida as keyof Regolazioni] as number) / quanto) * 100) : 100;
    for (const forza of new Set([100, Math.max(0, Math.min(100, stimata))])) { if (forza < 10) continue; const n = conPreset(r, p.valori, forza), giusti = numeri.filter(([k]) => Math.abs((n[k as keyof Regolazioni] as number) - (r[k as keyof Regolazioni] as number)) <= 1).length, punti = giusti + (filtro ? 1 : 0); if (punti / (numeri.length + (filtro ? 1 : 0)) >= 0.7 && (!meglio || punti > meglio.punti)) meglio = { id: p.id, forza, punti, v: p.valori }; }
  }
  if (!meglio) return null; const { id, forza, v } = meglio; return { id, forza, valori: (da) => conPreset(da, v, forza) };
}
