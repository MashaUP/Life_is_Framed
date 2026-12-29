// Un'esportazione da ripetere: la lascia l'elenco della Libreria, la prende l'editor appena apre quel progetto.
import type { Id, ProfiloEsportazione } from '../../nucleo/tipi.ts';

/** Che cosa si può esportare. */
export const CHE = ['pagina', 'tutte', 'formati', 'pdf', 'foglio', 'pannelli', 'video', 'gif', 'fotogrammi', 'nascita', 'interattiva'] as const;
export type Cosa = (typeof CHE)[number];
export interface Rifai { cosa: Cosa; prof: ProfiloEsportazione | null }

let attesa: { id: Id; x: Rifai } | null = null;
export const lasciaRifai = (id: Id, x: Rifai): void => { attesa = { id, x }; };
export function prendiRifai(id: Id): Rifai | null { const a = attesa; attesa = null; return a?.id === id ? a.x : null; }
