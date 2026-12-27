// Il riconoscimento delle foto: chi lo fa e il permesso di usarlo. Sta fuori dall'editor perché serve anche all'assistente e alle automazioni.
import { fornitori } from '../ai/fornitori.ts';
import { avvisa, conferma } from './avvisi.tsx';
import { peso } from './comuni.tsx';
import { cambiaPreferenze, preferenze } from './usa.ts';

export const motore = (): ReturnType<typeof fornitori>[number] | undefined => fornitori().find((f) => f.riconosci);

/** La prima volta dice che cosa si scarica e dove finisce la foto, poi non lo chiede più. */
export async function permessoAi(): Promise<boolean> {
  const chi = motore(); if (!chi || !(await chi.disponibile())) { avvisa('Questo browser non può far girare il riconoscimento. Gli strumenti manuali funzionano lo stesso.', { errore: true }); return false; }
  if (preferenze().ai) return true;
  if (!(await conferma({ titolo: 'Attivo il riconoscimento?', testo: `La prima volta scarica ${peso(chi.scarica)} dall’app stessa, poi funziona anche senza rete. Gira su questo dispositivo: le tue foto non vengono inviate a nessuno. Si spegne quando vuoi dalle Impostazioni.`, si: 'Attiva e continua' }))) return false;
  cambiaPreferenze({ ai: true }); return true;
}
