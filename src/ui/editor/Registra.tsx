// «Registra i passi»: si lavora come sempre, e alla fine ciò che si è fatto diventa un'automazione da rilanciare. Si registra dalla cronologia, quindi «Annulla» vale anche qui.
import { useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Check, Hand, X } from 'lucide-react';
import { nuovaAutomazione, type Evento } from '../../ai/automazioni.ts';
import { registra, type Registrata } from '../../ai/registra.ts';
import { dice, linguaPassi } from '../../ai/strumenti.ts';
import { prendi } from '../../dati/db.ts';
import { data, linguaApp, t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { salvaAutomazione } from '../assistente/flussi.ts';
import { avvisa, segnalaErrore } from '../avvisi.tsx';
import { Campo, Finestra, Scelte, Testo } from '../comuni.tsx';
import { vai } from '../percorso.ts';
import { vibra } from '../tatto.ts';
import { useEditore, useStato, type Editore } from './stato.ts';

export function cominciaRegistra(ed: Editore): void { ed.imposta({ registra: ed.passoOra, foglio: null }); vibra('lungo'); avvisa('Lavora come sempre: quando premi «Fine», i passi diventano un’automazione.', { dura: 6000 }); }
/** I passi dal punto di partenza fino a dove ci si trova. Se la cronologia è così lunga che il punto è uscito, si parte dal più vecchio rimasto. */
const fatti = (ed: Editore): readonly { nome: string; stato: Editore['passoOra']['stato'] }[] => { const da = ed.stato.registra; return da ? ed.storia.elenco.slice(ed.storia.elenco.indexOf(da) + 1, ed.storia.posizione + 1) : []; };

export function PillolaRegistra(): ReactElement | null {
  const ed = useEditore(), da = useStato((s) => s.registra), [esito, setEsito] = useState<Registrata | null>(null); useStato((s) => s.passo); useStato((s) => s.passi); if (!da) return null;
  const n = fatti(ed).length, fine = async (): Promise<void> => {
    linguaPassi(linguaApp()); const passi = fatti(ed), ricette = new Map<Id, string>(); for (const a of ed.stato.progetto.audio ?? []) { const r = await prendi('risorse', a.risorsa); if (r?.ricetta) ricette.set(a.risorsa, r.ricetta); }
    const r = registra(da.stato, passi, ricette); if (r.passi.length) { setEsito(r); return; }
    avvisa(passi.length ? 'Finora sono tutti gesti da fare a mano: spostare e disegnare non si possono ripetere su un’altra foto.' : 'Non hai ancora fatto niente: lavora sulla scena, poi premi «Fine».', { dura: 8000 });
  };
  return <>
    <div className="sopra-palco pillola registra" role="status"><i aria-hidden="true" /><span>{n ? tn(n, 'Registro: un passo', 'Registro: {1} passi') : 'Registro'}</span><button type="button" className="p piccolo primo" onClick={() => void fine().catch((e: unknown) => segnalaErrore(e))}>{t('Fine¦registrazione')}</button><button type="button" className="pi mini" aria-label="Smetti di registrare" title="Smetti di registrare: la scena resta com’è" onClick={() => ed.imposta({ registra: null })}><X size={16} /></button></div>
    {esito && createPortal(<Esito r={esito} riprendi={() => setEsito(null)} fatto={() => { setEsito(null); ed.imposta({ registra: null }); }} />, document.body)}
  </>;
}

function Esito({ r, riprendi, fatto }: { r: Registrata; riprendi: () => void; fatto: () => void }): ReactElement {
  const [passi, setPassi] = useState(r.passi), [nome, setNome] = useState(() => t('Registrata il {1}', data(new Date(), { day: 'numeric', month: 'long' }))), [evento, setEvento] = useState<Evento>('mano');
  const salva = async (): Promise<void> => { try { await salvaAutomazione(nuovaAutomazione({ nome: nome.trim() || dice(passi[0]!), evento, azioni: passi, descrizione: r.aMano.length ? t('Da fare a mano: {1}', r.aMano.join(', ')).slice(0, 300) : '' })); fatto(); avvisa('Automazione pronta', { azione: { nome: 'Guardala', fai: () => vai('/assistente/automazioni') } }); } catch (e) { segnalaErrore(e); } };
  return (
    <Finestra titolo="I passi che hai fatto" nome="registrati" chiudi={riprendi} piede={<><button type="button" className="p vuoto" onClick={riprendi}>Continuo a registrare</button><button type="button" className="p primo spinge" disabled={!passi.length} onClick={() => void salva()}><Check size={17} />Salva l’automazione</button></>}>
      <div className="colonna">
        <p className="tenue">Su un’altra foto l’assistente li rifà in quest’ordine, e ti mostra il risultato prima di applicarlo. Togli quelli che non servono.</p>
        <ol className="passi-registrati">{passi.map((p, i) => <li key={i}><span>{dice(p)}</span><button type="button" className="pi mini" aria-label={t('Togli «{1}»', dice(p))} onClick={() => setPassi(passi.filter((_, j) => j !== i))}><X size={16} /></button></li>)}</ol>
        {r.aMano.length > 0 && <section className="nota-info"><Hand size={16} /><span>{t('Da fare a mano, perché dipende dalla foto: {1}.', r.aMano.join(', '))}</span></section>}
        <Campo nome="Nome"><Testo value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} /></Campo>
        <div className="campo"><span className="nome">Quando</span><Scelte etichetta="Quando" valore={evento as 'mano' | 'foto'} voci={[{ v: 'mano', nome: 'La avvio io' }, { v: 'foto', nome: 'A ogni foto importata' }]} cambia={setEvento} /></div>
      </div>
    </Finestra>
  );
}
