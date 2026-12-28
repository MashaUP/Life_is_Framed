// Cerchiare una cosa sulla foto. Si trova dove uno la cerca: tra gli adesivi, con le frecce e negli strumenti di selezione.
import type { ReactElement } from 'react';
import { avvisa } from '../avvisi.tsx';
import { Disegno } from '../disegno.tsx';
import { useEditore, useStato, type Editore } from './stato.ts';

/** Prende in mano lo strumento. Sul telefono il foglio si chiude: serve vedere la foto. */
export function cerchia(ed: Editore, giri: 'uno' | 'tanti'): void {
  const { strumento, maschera } = ed.stato; if (strumento === 'cerchia' && maschera.giri === giri) { ed.usa('seleziona'); return; }
  if (!ed.fotoAttiva?.risorsa) { avvisa('Aggiungi prima una foto alla pagina.'); return; }
  ed.scegli([]); ed.usa('cerchia', { maschera: { ...maschera, giri }, confronto: false, ...(ed.telefono ? { foglio: null } : {}) });
}

export function Cerchia(): ReactElement {
  const ed = useEditore(), on = useStato((s) => s.strumento) === 'cerchia', giri = useStato((s) => s.maschera.giri);
  const b = (v: 'uno' | 'tanti', nome: string, disegno: string, spessore: number): ReactElement => <button type="button" aria-pressed={on && giri === v} onClick={() => cerchia(ed, v)}><Disegno chiave={disegno} lato={44} spessore={spessore} />{nome}</button>;
  return <section className="cerchia" aria-label="Cerchia una cosa"><h3>Cerchia una cosa</h3><div>{b('tanti', 'Più giri', 'cerchi', 2.2)}{b('uno', 'Un giro', 'cerchio', 3.6)}</div><p className="minuto" role="status">{on ? 'Ora trascina intorno alla cosa, sulla foto.' : 'Poi trascina intorno alla cosa, sulla foto.'}</p></section>;
}
