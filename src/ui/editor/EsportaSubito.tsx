// «Esporta» tenuto premuto: il file parte con le scelte dell'ultima volta, senza aprire la finestra.
import { useEffect, type ReactElement } from 'react';
import { PROFILI } from '../../modelli/profili.ts';
import { t } from '../../nucleo/lingue.ts';
import { avvisa } from '../avvisi.tsx';
import { preferenze, useLibreria, useStabile } from '../usa.ts';
import { esporta, inFondo, NOMI_COSA, partenza } from './produci.ts';
import { useEditore } from './stato.ts';

/** Non disegna niente: aspetta «lif:esporta-subito». La prima volta non c'è niente da ripetere, e si apre la finestra. */
export function EsportaSubito({ esporta: apri }: { esporta: () => void }): ReactElement | null {
  const ed = useEditore(), miei = useLibreria('profilo'), fai = useStabile((): void => {
    if (!preferenze().esporta) { avvisa('Non hai ancora esportato niente: scegli come, e la prossima volta basterà tenere premuto.'); apri(); return; }
    const x = partenza(ed.stato.progetto, ed.stato.indice, [...PROFILI, ...miei.map((y) => ({ ...y.dati, id: y.id, nome: y.nome }))], ed.passiPagina, null, true);
    avvisa(t('Esporto {1}, come l’ultima volta', t(NOMI_COSA[x.cosa])), { chiave: 'esporto' }); inFondo(esporta(x, true).id);
  });
  useEffect(() => { document.addEventListener('lif:esporta-subito', fai); return () => document.removeEventListener('lif:esporta-subito', fai); }, [fai]);
  return null;
}
