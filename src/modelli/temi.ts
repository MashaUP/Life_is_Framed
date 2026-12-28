// Temi dell'interfaccia disegnata sulle foto. Un tema decide font, tasti, contorni e fondi dei nuovi elementi e può essere applicato a tutta la pagina.
import type { Contorno, StileFreccia, StileGlifo, Tema } from '../nucleo/tipi.ts';

export const contornoBase = (x: Partial<Contorno> = {}): Contorno => ({
  visibile: true, stile: 'schizzo', colore: '#ffffff', spessore: 5, opacita: 1, bagliore: 18, coloreBagliore: '#ffffff', sfoca: 10, distanza: 2, tremolio: 26, leviga: 30,
  soloEsterno: false, velo: 0, coloreVelo: '#ffffff', tratti: null, interne: 0, animato: false, velocita: 5, ...x,
});
export const frecciaBase = (x: Partial<StileFreccia> = {}): StileFreccia => ({
  colore: '#ffffff', spessore: 4.5, curva: 0.22, punta: 'aperta', puntaInizio: 'nessuna', tratteggio: false, tremolio: 18, grandezza: 19, ...x,
});
export const glifoBase = (x: Partial<StileGlifo> = {}): StileGlifo => ({ aspetto: 'pieno', colore: '#ffffff', coloreSegno: '#14161f', dimensione: 60, ...x });

export const TEMI: readonly Tema[] = [
  {
    id: 'gesso', nome: 'Gesso', fontGioco: 'coming-soon-400', fontDiario: 'shadows-into-light-400', fontTitoli: 'josefin-sans-300', colore: '#ffffff', inchiostro: '#2b3353', accento: '#c3c6ff',
    rinforzo: 0.9, spaziatura: 0.06, glifo: glifoBase(), contorno: contornoBase(), freccia: frecciaBase(), fondoPrompt: 'nessuno', fondoEtichetta: 'nessuno', coloreFondo: '#11172b', dialogo: 'sottotitolo',
  },
  {
    id: 'schizzo', nome: 'Schizzo', fontGioco: 'patrick-hand-400', fontDiario: 'indie-flower-400', fontTitoli: 'rock-salt-400', colore: '#ffffff', inchiostro: '#23283d', accento: '#8fb7e8',
    rinforzo: 0, spaziatura: 0.04, glifo: glifoBase({ aspetto: 'anello', coloreSegno: '#ffffff', dimensione: 62 }), contorno: contornoBase({ stile: 'doppio', spessore: 4, tremolio: 48, bagliore: 0 }),
    freccia: frecciaBase({ spessore: 4, tremolio: 36, curva: 0.3 }), fondoPrompt: 'striscia', fondoEtichetta: 'nessuno', coloreFondo: '#0e1322', dialogo: 'riquadro',
  },
  {
    id: 'nitido', nome: 'Nitido', fontGioco: 'mali-300', fontDiario: 'patrick-hand-400', fontTitoli: 'oswald-300', colore: '#ffffff', inchiostro: '#1f2438', accento: '#ffffff',
    rinforzo: 0.5, spaziatura: 0.05, glifo: glifoBase({ aspetto: 'pulito' }), contorno: contornoBase({ stile: 'pulito', spessore: 6, tremolio: 0, bagliore: 0, leviga: 45 }),
    freccia: frecciaBase({ tremolio: 0, spessore: 5, punta: 'piena' }), fondoPrompt: 'nessuno', fondoEtichetta: 'nessuno', coloreFondo: '#0f1424', dialogo: 'sottotitolo',
  },
  {
    id: 'notte', nome: 'Notte blu', fontGioco: 'zen-kurenaido-400', fontDiario: 'over-the-rainbow-400', fontTitoli: 'josefin-sans-300', colore: '#dfe6ff', inchiostro: '#26315c', accento: '#8fa2ff',
    rinforzo: 0.8, spaziatura: 0.08, glifo: glifoBase({ aspetto: 'anello', colore: '#dfe6ff', coloreSegno: '#dfe6ff' }), contorno: contornoBase({ stile: 'alone', colore: '#e8edff', coloreBagliore: '#7f96ff', bagliore: 70, sfoca: 26, spessore: 4, tremolio: 14 }),
    freccia: frecciaBase({ colore: '#dfe6ff' }), fondoPrompt: 'striscia', fondoEtichetta: 'nessuno', coloreFondo: '#0b1230', dialogo: 'cinema',
  },
  {
    id: 'tramonto', nome: 'Ora dorata', fontGioco: 'coming-soon-400', fontDiario: 'la-belle-aurore-400', fontTitoli: 'cormorant-garamond-400', colore: '#fff6e8', inchiostro: '#4b2f2a', accento: '#ffb98a',
    rinforzo: 0.9, spaziatura: 0.06, glifo: glifoBase({ colore: '#fff6e8', coloreSegno: '#4b2a22' }), contorno: contornoBase({ colore: '#fff6e8', coloreBagliore: '#ffb067', bagliore: 48, sfoca: 20 }),
    freccia: frecciaBase({ colore: '#fff6e8' }), fondoPrompt: 'nessuno', fondoEtichetta: 'nessuno', coloreFondo: '#2b1614', dialogo: 'sottotitolo',
  },
  {
    id: 'quaderno', nome: 'Quaderno', fontGioco: 'shadows-into-light-400', fontDiario: 'reenie-beanie-400', fontTitoli: 'permanent-marker-400', colore: '#ffffff', inchiostro: '#24345f', accento: '#d2607c',
    rinforzo: 0.5, spaziatura: 0.03, glifo: glifoBase({ aspetto: 'anello', coloreSegno: '#ffffff' }), contorno: contornoBase({ stile: 'gesso', spessore: 7, tremolio: 40, bagliore: 0 }),
    freccia: frecciaBase({ spessore: 4, tremolio: 45, curva: 0.34 }), fondoPrompt: 'nastro', fondoEtichetta: 'nastro', coloreFondo: '#e3d8c4', dialogo: 'riquadro',
  },
];

export const temaBase = (id: string): Tema => TEMI.find((t) => t.id === id) ?? TEMI[0]!;
