// Formati di esportazione pronti.
import type { ProfiloEsportazione } from '../nucleo/tipi.ts';

const p = (id: string, nome: string, w: number, h: number, adatta: ProfiloEsportazione['adatta'] = 'contieni'): ProfiloEsportazione => ({ id, nome, w, h, adatta, colore: '#0e1428', formato: 'jpeg', qualita: 92, personale: false });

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
];
