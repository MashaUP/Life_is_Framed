// Formati di esportazione pronti.
import type { Foglio, ProfiloEsportazione } from '../nucleo/tipi.ts';

const p = (id: string, nome: string, w: number, h: number, adatta: ProfiloEsportazione['adatta'] = 'contieni'): ProfiloEsportazione => ({ id, nome, w, h, adatta, colore: '#0e1428', formato: 'jpeg', qualita: 92, personale: false });

/** Un foglio vero, a 300 punti per pollice: larghezza e altezza seguono la pagina quando si esporta. */
const carta = (id: string, nome: string, foglio: Foglio, mm: readonly [number, number], margine: number, colore: string): ProfiloEsportazione => ({ ...p(id, nome, Math.round((mm[0] / 25.4) * 300), Math.round((mm[1] / 25.4) * 300)), colore, qualita: 95, stampa: { foglio, punti: 300, margine } });

export const PROFILI: readonly ProfiloEsportazione[] = [
  { ...p('originale', 'Risoluzione originale', 0, 0, 'originale'), formato: 'png' },
  p('quadrato', 'Instagram quadrato', 1080, 1080),
  p('ritratto-social', 'Instagram verticale 4:5', 1080, 1350),
  p('storie', 'Storie e Reel', 1080, 1920),
  p('verticale', 'Social verticale 3:4', 1080, 1440),
  p('sfondo-pc', 'Sfondo per il computer', 3840, 2160, 'riempi'),
  p('sfondo-telefono', 'Sfondo per il telefono', 1440, 3120, 'riempi'),
  p('orizzontale', 'Orizzontale 3:2', 3000, 2000),
  p('ritratto', 'Verticale 2:3', 2000, 3000),
  carta('diario', 'Pagina di diario, A5', 'a5', [148, 210], 8, '#f4efe6'),
  carta('fumetto', 'Albo a fumetti, 17 × 26 cm', 'fumetto', [170, 260], 8, '#ffffff'),
  carta('storyboard', 'Storyboard, A4', 'a4', [210, 297], 12, '#ffffff'),
];
