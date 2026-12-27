// La pagina delle lezioni e degli esempi: si impara sull'app vera, un minuto alla volta.
import { useEffect, type ReactElement } from 'react';
import { Check, Play, RotateCcw } from 'lucide-react';
import { numero, t } from '../../nucleo/lingue.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Levetta } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { usePercorso, vai } from '../percorso.ts';
import { Esempi } from '../ScegliModello.tsx';
import { cambiaPreferenze, usePreferenze } from '../usa.ts';
import { GUIDE, guida } from './elenco.ts';
import { avviaGuida } from './Giro.tsx';
import './guide.css';

const parti = (k: string): void => void avviaGuida(k).catch((e: unknown) => segnalaErrore(e));
export function Impara(): ReactElement {
  const p = usePercorso(), { impara } = usePreferenze(), fatte = GUIDE.filter((g) => impara.fatti.includes(g.chiave)).length;
  // Un indirizzo come /impara/diario fa partire subito la sua lezione
  useEffect(() => { const k = p[1]; if (k && guida(k)) { vai('/impara'); parti(k); } }, [p]);
  return (
    <div className="pagina-area">
      <header className="testata"><div><h1>Impara facendo</h1><p>Dieci lezioni da un minuto. Si fanno sull’app vera: segui l’anello, e la lezione va avanti da sola.</p></div>{fatte > 0 && <p className="minuto">{t('{1} lezioni su {2}', numero(fatte), numero(GUIDE.length))}</p>}</header>
      <ol className="lezioni">{GUIDE.map((g) => { const si = impara.fatti.includes(g.chiave); return <li key={g.chiave} className={si ? 'fatta' : ''}><span className="segno-auto"><Disegno chiave={g.disegno} lato={38} spessore={5} />{si && <Check size={18} aria-label="Fatta" />}</span><div><h2>{t(g.titolo)}</h2><p className="tenue">{t(g.descrizione)}</p></div><button type="button" className={`p piccolo${si ? ' vuoto' : ''}`} onClick={() => parti(g.chiave)}>{si ? <><RotateCcw size={15} />Rifalla</> : <><Play size={15} />Comincia</>}</button></li>; })}</ol>
      <section className="sezione"><header><h2>Scene da smontare</h2></header><p className="tenue sotto-titolo">Esempi già montati: aprine uno, sposta le cose, guarda come sono fatte.</p><Esempi /></section>
      <section className="sezione"><Levetta nome="Spiega gli strumenti la prima volta" spiega="Due righe quando apri qualcosa di nuovo. Si chiudono con un tocco." attiva={!impara.spento} cambia={(si) => cambiaPreferenze({ impara: { ...impara, spento: !si } })} />{impara.visti.length > 0 && <p><button type="button" className="p piccolo" onClick={() => cambiaPreferenze({ impara: { ...impara, visti: [], spento: false } })}><RotateCcw size={15} />Rivedi tutte le spiegazioni</button></p>}</section>
    </div>
  );
}
