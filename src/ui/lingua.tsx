// La scelta della lingua: nelle Impostazioni e in fondo alla Home. Ogni lingua è scritta nella sua lingua, così si trova anche chi non capisce quella di adesso.
import type { ReactElement } from 'react';
import { Languages } from 'lucide-react';
import { scriviValore } from '../dati/db.ts';
import { LINGUE, linguaApp, type LinguaApp } from '../nucleo/lingue.ts';
import { cambiaLingua } from '../servizi/lingua.ts';
import { cambiaPreferenze, preferenze } from './usa.ts';

/** Cambia lingua all'app e, se andavano insieme, anche alle azioni dei progetti nuovi. */
async function scegli(l: LinguaApp): Promise<void> {
  if (preferenze().lingua === linguaApp()) { cambiaPreferenze({ lingua: l }); await scriviValore('preferenze', preferenze()).catch(() => { /* la lingua cambia lo stesso */ }); }
  cambiaLingua(l);
}
export const SceltaLingua = ({ className = 'testo' }: { className?: string }): ReactElement => <select className={className} aria-label="Lingua dell’app" value={linguaApp()} onChange={(e) => void scegli(e.target.value as LinguaApp)}>{(Object.keys(LINGUE) as LinguaApp[]).map((l) => <option key={l} value={l} lang={l}>{LINGUE[l]}</option>)}</select>;
export const LinguaInFondo = (): ReactElement => <label className="lingua-in-fondo" title="Lingua dell’app"><Languages size={15} aria-hidden="true" /><SceltaLingua className="" /></label>;
