// «Questo diventa il mio stile»: l'aspetto di ciò che hai scelto entra nel tuo tema, e gli elementi nuovi nascono così. Le scene già fatte restano come sono.
import type { ReactElement } from 'react';
import { BadgeCheck } from 'lucide-react';
import { metti, prendi, togli } from '../../dati/db.ts';
import { cheStile, temaDa } from '../../modelli/mioStile.ts';
import { nuovoId } from '../../nucleo/id.ts';
import { t } from '../../nucleo/lingue.ts';
import type { Elemento } from '../../nucleo/tipi.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { cambiaPreferenze, preferenze } from '../usa.ts';
import { useEditore, type Editore } from './stato.ts';

export async function mioStile(ed: Editore, e: Elemento): Promise<void> {
  const che = cheStile(e); if (!che) return; const pr = ed.stato.progetto.tema, prima = preferenze().tema, ora = Date.now();
  try {
    const gia = await prendi('libreria', pr), mio = gia?.tipo === 'tema' ? gia : null, id = mio?.id ?? nuovoId('tema'), nome = mio?.nome ?? t('Il mio stile');
    await metti('libreria', { id, tipo: 'tema', nome, creato: mio?.creato ?? ora, modificato: ora, dati: { ...temaDa(mio?.dati ?? ed.tema, e), id, nome } });
    if (pr !== id) ed.modificaProgetto('Il mio stile', (q) => ({ ...q, tema: id })); if (prima !== id) cambiaPreferenze({ tema: id });
    avvisa(mio ? t('{1}: «{2}» ora fa così. Vale per gli elementi nuovi.', t(che), nome) : t('{1}: da qui in poi gli elementi nuovi nascono così. Trovi «{2}» tra i tuoi temi.', t(che), nome), { dura: 9000, azione: { nome: t('Annulla¦passo'), fai: async () => { try { if (mio) await metti('libreria', mio); else await togli('libreria', id); if (pr !== id && ed.stato.progetto.tema === id) ed.modificaProgetto('Tema di prima', (q) => ({ ...q, tema: pr })); cambiaPreferenze({ tema: prima }); } catch (x) { segnalaErrore(x); } } } });
  } catch (x) { segnalaErrore(x); }
}
export function MioStile({ e }: { e: Elemento }): ReactElement | null {
  const ed = useEditore(); if (!cheStile(e)) return null;
  return <button type="button" className="p piccolo" title="Gli elementi nuovi nasceranno così. Le scene già fatte non cambiano" onClick={() => void mioStile(ed, e)}><BadgeCheck size={16} />Questo diventa il mio stile</button>;
}
