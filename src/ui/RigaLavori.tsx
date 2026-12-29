// Ciò che l'app sta preparando mentre si fa altro: una riga per lavoro, con quanto manca e come fermarlo.
import type { ReactElement } from 'react';
import { LoaderCircle } from 'lucide-react';
import { t } from '../nucleo/lingue.ts';
import { useLavori } from './lavori.ts';

export function RigaLavori(): ReactElement | null {
  const l = useLavori().filter((x) => x.inFondo); if (!l.length) return null;
  return <>{l.map((x) => { const quanto = x.tot > 1 ? Math.round((x.fatto / x.tot) * 100) : null; return (
    <div key={x.id} className="avviso lavoro" role="group" aria-live="off">
      <LoaderCircle size={17} className="gira" /><span><span className="taglia">{t('Preparo {1}: «{2}»', t(x.che), x.titolo)}</span>{quanto !== null && <b> {quanto}%</b>}{x.dalVivo && <small> Lascia l’app aperta davanti.</small>}</span>
      <button type="button" onClick={x.ferma}>Ferma</button><i className="quanto" style={{ width: `${quanto ?? 0}%` }} />
    </div>); })}</>;
}
