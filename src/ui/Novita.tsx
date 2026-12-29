// La prima volta dopo un aggiornamento: tre righe su che cosa è cambiato, ognuna con dove provarla. Si butta via con il dito, come gli avvisi, e non torna più.
import { type ReactElement } from 'react';
import { X } from 'lucide-react';
import { VERSIONE } from '../servizi/aggiornamenti.ts';
import { useVia } from './gesti.ts';
import { vai } from './percorso.ts';
import { cambiaPreferenze, usePreferenze } from './usa.ts';

/** Si riscrive quando esce una versione con qualcosa da raccontare; le correzioni piccole non disturbano nessuno. */
const NOVITA = { versione: '1.6.0', voci: [
  { testo: 'Ciò che elimini resta trenta giorni in «Eliminati di recente»: l’app non ti chiede più conferma ogni volta.', che: 'Guarda dov’è', dove: '/impostazioni/eliminati' },
  { testo: 'Due dita per annullare, una pressione lunga per il menu, un colpo di dito per mandare via un avviso.', che: 'Prova i gesti', dove: '/impostazioni/gesti' },
  { testo: 'Il «+» comincia tutto da un posto solo, e la lente in alto cerca in tutta l’app. Lo Studio è lì dentro.', che: 'Guarda i progetti', dove: '/editor' },
] };
const piu = (a: string, b: string): boolean => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return false; };

export function Novita(): ReactElement | null {
  const { versioneVista } = usePreferenze(), basta = (): void => cambiaPreferenze({ versioneVista: VERSIONE }), via = useVia(basta, undefined, false);
  if (!piu(NOVITA.versione, versioneVista || '0.0.0') || piu(NOVITA.versione, VERSIONE)) return null;
  return (
    <aside className="novita" aria-label="Novità" {...via}>
      <header><h2>Che cosa c’è di nuovo</h2><span className="minuto">{VERSIONE}</span><button type="button" className="pi mini spinge" aria-label="Chiudi le novità" onClick={basta}><X size={18} /></button></header>
      <ul>{NOVITA.voci.map((v) => <li key={v.dove}><span>{v.testo}</span><button type="button" className="p piccolo" onClick={() => { basta(); vai(v.dove); }}>{v.che}</button></li>)}</ul>
    </aside>
  );
}
