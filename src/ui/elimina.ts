// Eliminare pezzi della Libreria: lo fanno la Libreria, lo Studio e l'editor, sempre allo stesso modo.
import { butta } from '../dati/cestino.ts';
import type { VoceLibreria } from '../dati/tipi-dati.ts';
import { eliminaPerOra } from './avvisi.tsx';

export const eliminaVoci = (l: readonly VoceLibreria[]): Promise<boolean> => { const v = l.length === 1 ? l[0]! : null; return !l.length ? Promise.resolve(false) : eliminaPerOra(!v ? `${l.length} pezzi eliminati dalla Libreria` : v.tipo === 'font' ? `«${v.nome}» eliminato: i testi che lo usano passano a un altro carattere` : `«${v.nome}» eliminato`, () => butta(l.map((x) => ({ genere: 'libreria', titolo: x.nome, foto: x.tipo === 'adesivo' ? x.dati.risorsa : x.tipo === 'modello' ? x.miniatura : null, via: [{ t: 'libreria', togli: x.id }], righe: [{ t: 'libreria', metti: x }] }))), 'libreria', l.length); };
export const eliminaVoce = (v: VoceLibreria): Promise<boolean> => eliminaVoci([v]);
