// Sul telefono, in cima a ogni area: la lente che cerca ovunque e le Impostazioni. Scorrendo diventa una riga con il titolo e i filtri della pagina.
import { useEffect, useState, type ReactElement } from 'react';
import { Search, Settings } from 'lucide-react';
import { PallinoVersione } from './pezzi.tsx';
import { inCima } from './scorrimento.ts';

export function BarraAlta({ giu, dove, cerca }: { /** Il titolo grande è già uscito dallo schermo. */ giu: boolean; dove: string; cerca: () => void }): ReactElement {
  const [titolo, set] = useState(''); useEffect(() => { if (giu) set(document.querySelector('#contenuto h1')?.textContent ?? ''); }, [giu, dove]);
  return (
    <div className={`barra-alta${giu ? ' stretta-testata' : ''}`}>
      <button type="button" className="titolo-alto" aria-hidden="true" tabIndex={-1} onClick={inCima}><span className="taglia">{titolo}</span></button><span className="posto-filtri" />
      <button type="button" className="pi" aria-label="Cerca ovunque" title="Cerca ovunque" onClick={cerca}><Search size={21} /></button>
      <a className="pi" href="#/impostazioni" aria-label="Impostazioni" title="Impostazioni" aria-current={dove.startsWith('impostazioni') ? 'page' : undefined}><Settings size={21} /><PallinoVersione /></a>
    </div>
  );
}
