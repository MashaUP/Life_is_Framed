// Due righe la prima volta che si apre uno strumento. Non blocca niente, si chiude con un tocco e non torna più.
import type { ReactElement } from 'react';
import { segnalaErrore } from '../avvisi.tsx';
import { t } from '../../nucleo/lingue.ts';
import { usePreferenze } from '../usa.ts';
import { SPIEGAZIONI } from './elenco.ts';
import { segnaVista, useCorso } from './stato.ts';

export function PrimaVolta({ chiave }: { chiave: string }): ReactElement | null {
  const { impara } = usePreferenze(), corso = useCorso(), s = SPIEGAZIONI[chiave]; if (!s || impara.spento || corso || impara.visti.includes(chiave)) return null;
  return <div className="prima-volta" role="note"><p>{t(s.testo)}</p><div className="riga">{s.guida && <button type="button" className="p piccolo" onClick={() => { segnaVista(chiave); void import('./Giro.tsx').then((m) => m.avviaGuida(s.guida!)).catch((e: unknown) => segnalaErrore(e)); }}>Fammi vedere</button>}<button type="button" className="p piccolo vuoto" onClick={() => segnaVista(chiave)}>Ho capito</button></div></div>;
}
