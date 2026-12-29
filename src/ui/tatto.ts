// Il telefono risponde al tatto: colpetti brevi quando qualcosa si aggancia, parte o si elimina. Si spengono in Impostazioni › Con le dita.
// Sui telefoni Android lo fa il browser stesso; su iPhone e sui computer non succede niente.
import { fruscio } from './suonini.ts';
import { preferenze } from './usa.ts';

const COLPI = { aggancio: 8, lungo: 16, via: [10, 40, 14], fatto: 12, passo: 6 } as const;
export const puoVibrare = (): boolean => typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
export function vibra(che: keyof typeof COLPI): void {
  if (che === 'via') fruscio('via');
  if (!preferenze().tatto || !puoVibrare()) return;
  const c = COLPI[che]; try { navigator.vibrate(typeof c === 'number' ? c : [...c]); } catch { /* il telefono non vuole: si va avanti lo stesso */ }
}
