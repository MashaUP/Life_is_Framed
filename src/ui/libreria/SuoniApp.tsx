// I suoni che fa l'app: musica, ambienti ed effetti calcolati sul momento. Si ascoltano, se ne chiede un'altra versione, si aggiungono ai propri.
import { useState, type ReactElement } from 'react';
import { Check, Dices, Plus } from 'lucide-react';
import { SUONI_PRONTI, type GenereSuono } from '../../dati/sintesi.ts';
import { PRONTO } from '../../dati/sintetizza.ts';
import { prendiPronto } from '../../esporta/suoni-pronti.ts';
import type { Risorsa } from '../../nucleo/tipi.ts';
import { segnalaErrore } from '../avvisi.tsx';
import { Finestra, Scelte } from '../comuni.tsx';
import { Disegno } from '../disegno.tsx';
import { Ascolta, orologio, useLettore } from '../suoni.tsx';

const GENERI: Record<GenereSuono, string> = { musica: 'Musica', ambiente: 'Ambienti', effetto: 'Effetti' };
export function SuoniApp({ chiudi, dopo }: { chiudi: () => void; dopo: (r: Risorsa) => void | Promise<void> }): ReactElement {
  const l = useLettore(), [genere, setGenere] = useState<GenereSuono>('musica'), [versioni, setV] = useState<Record<string, number>>({}), [presi, setPresi] = useState<readonly string[]>([]), [carico, setCarico] = useState<string | null>(null);
  const aggiungi = async (r: string): Promise<void> => { setCarico(r); try { await dopo(await prendiPronto(r)); setPresi((p) => [...p, r]); } catch (e) { segnalaErrore(e); } finally { setCarico(null); } };
  return (
    <Finestra titolo="Suoni dell’app" nome="suoni-app" chiudi={() => { l.ferma(); chiudi(); }} piede={<button type="button" className="p primo spinge" onClick={() => { l.ferma(); chiudi(); }}>Fatto</button>}>
      <div className="colonna suoni-app">
        <p className="tenue">Li compone l’app qui sul dispositivo: sono originali e li puoi usare e pubblicare come vuoi. Musica e ambienti si ripetono senza interruzioni.</p>
        <Scelte etichetta="Che cosa ti serve" valore={genere} cambia={(v) => { l.ferma(); setGenere(v); }} voci={(Object.keys(GENERI) as GenereSuono[]).map((v) => ({ v, nome: GENERI[v] }))} />
        <ul className="elenco-suoni stretto">{SUONI_PRONTI.filter((x) => x.genere === genere).map((x) => {
          const n = versioni[x.chiave] ?? 1, r = `${x.chiave}/${n}`, id = PRONTO + r, preso = presi.includes(r), suona = l.id === id && l.suona;
          return <li key={x.chiave} className={l.id === id ? 'attivo' : undefined}><Ascolta x={{ id, nome: x.nome }} l={l} piccolo /><Disegno chiave={x.disegno} lato={34} spessore={3} /><span className="chi"><strong className="taglia">{x.nome}</strong><span className="minuto">{x.spiega}{n > 1 && <>, versione {n}</>}{suona && <Tempo t={l.t} />}</span></span>
            {genere !== 'effetto' && <button type="button" className="pi mini" aria-label={`Un’altra versione di «${x.nome}»`} title="Un’altra versione" onClick={() => { setV({ ...versioni, [x.chiave]: n + 1 }); l.vai(`${PRONTO}${x.chiave}/${n + 1}`, 0); }}><Dices size={17} /></button>}
            <button type="button" className="p piccolo" disabled={carico !== null || preso} aria-busy={carico === r} aria-label={preso ? `«${x.nome}» aggiunto` : `Aggiungi «${x.nome}»`} onClick={() => void aggiungi(r)}>{preso ? <Check size={15} /> : <Plus size={15} />}<span>{carico === r ? 'Preparo…' : preso ? 'Aggiunto' : 'Aggiungi'}</span></button></li>; })}</ul>
      </div>
    </Finestra>
  );
}
/** I secondi che passano, senza ridisegnare l'elenco. */
function Tempo({ t }: { t: () => number }): ReactElement { return <span ref={(e) => { if (!e) return; const id = setInterval(() => { e.textContent = ` · ${orologio(t(), false)}`; }, 250); return () => clearInterval(id); }} />; }
