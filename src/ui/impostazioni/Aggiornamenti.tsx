// Impostazioni › Aggiornamenti, solo nell'app Android: che versione hai, se ne è uscita una nuova, che cosa porta. La scarica, la controlla e la passa ad Android, che chiede conferma.
import { useSyncExternalStore, type ReactElement } from 'react';
import { CircleArrowUp, CircleCheck, Download, ExternalLink, HardDriveDownload, PackageCheck, RefreshCw } from 'lucide-react';
import { cerca, ferma, installa, quandoAggiorna, scarica, statoAggiorna } from '../../servizi/aggiorna-apk.ts';
import { APK, confronta, VERSIONE } from '../../servizi/aggiornamenti.ts';
import { apriLink } from '../../servizi/piattaforma.ts';
import { data, t } from '../../nucleo/lingue.ts';
import { conferma, segnalaErrore } from '../avvisi.tsx';
import { fa, Levetta, peso } from '../comuni.tsx';
import { faiBackup } from '../copie.ts';
import { cambiaPreferenze, useLink, usePreferenze } from '../usa.ts';
import './impostazioni.css';

export function Aggiornamenti(): ReactElement {
  const s = useSyncExternalStore(quandoAggiorna, statoAggiorna), { aggiornamenti: a, rete, ultimoBackup } = usePreferenze(), { links } = useLink(), nuova = !!s.novita && confronta(VERSIONE, s.novita.versione) < 0, quanto = s.totale ? Math.min(100, Math.round((s.fatti / s.totale) * 100)) : 0;
  const guarda = async (): Promise<void> => { if (!rete && !(await conferma({ titolo: 'Controllo la versione su GitHub?', testo: 'Nelle Impostazioni hai scelto di non usare la rete. Per questo controllo l’app legge un piccolo file pubblico: non invia niente di tuo.', si: 'Controlla' }))) return; await cerca(); };
  return (
    <div className="aggiornamenti">
      <section className={`riquadro versione-ora${nuova ? ' nuova' : ''}`}>
        <div className="riga">{nuova ? <CircleArrowUp size={26} aria-hidden="true" /> : <CircleCheck size={26} aria-hidden="true" />}<div><h2>{nuova ? t('È uscita la {1}', s.novita!.versione) : t('Life is Framed {1}', VERSIONE)}</h2><p className="tenue" role="status">{s.fase === 'cerca' ? 'Controllo…' : nuova ? t('Tu hai la {1}.', VERSIONE) : s.novita ? 'Hai l’ultima versione.' : a.quando ? t('Ultimo controllo {1}.', fa(a.quando)) : 'Non ho ancora controllato.'}</p></div></div>
        {nuova && <>{s.novita!.data && <p className="minuto">{data(new Date(s.novita!.data), { day: 'numeric', month: 'long', year: 'numeric' })}</p>}{s.novita!.note.length > 0 && <ul className="note-versione">{s.novita!.note.map((x) => <li key={x}>{x}</li>)}</ul>}</>}
        {s.fase === 'scarica' && <div className="scaricamento" role="progressbar" aria-label={t('Scarico la {1}', s.novita?.versione ?? '')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={quanto}><i><b style={{ width: `${quanto}%` }} /></i><span className="minuto">{s.totale ? t('{1} di {2}', peso(s.fatti), peso(s.totale)) : peso(s.fatti)}</span></div>}
        {s.guaio && <p className="errore" role="alert">{s.guaio}</p>}
        {s.permesso && s.fase === 'pronta' && <p>Android ti ha portato nelle sue impostazioni: accendi «Consenti da questa origine» per Life is Framed, torna qui e premi Installa.</p>}
        <div className="riga capo">
          {s.fase === 'scarica' ? <button type="button" className="p" onClick={ferma}>Ferma</button>
            : nuova && s.fase === 'pronta' ? <button type="button" className="p primo" onClick={() => void installa()}><PackageCheck size={18} />Installa</button>
              : nuova ? <button type="button" className="p primo" onClick={() => void scarica()}><Download size={18} />Scarica e installa</button>
                : <button type="button" className="p primo" disabled={s.fase === 'cerca'} onClick={() => void guarda().catch((e: unknown) => segnalaErrore(e))}><RefreshCw size={17} />Cerca aggiornamento</button>}
          {nuova && s.fase !== 'scarica' && <button type="button" className="p vuoto" onClick={() => apriLink(APK)}><ExternalLink size={16} />Apri la pagina della release</button>}
        </div>
      </section>
      <div className="gruppi-impostazioni">
        <section><h2>Da sola</h2><Levetta nome="Controlla una volta al giorno" spiega="Quando apri l’app legge un piccolo file pubblico su GitHub e, se c’è una versione nuova, te lo dice. Non la scarica finché non lo chiedi tu." attiva={a.auto && rete} spenta={!rete} cambia={(auto) => cambiaPreferenze({ aggiornamenti: { ...a, auto } })} />{!rete && <p className="tenue">Spento, perché in Generali hai scelto di non usare la rete.</p>}</section>
        <section><h2>I tuoi dati restano</h2><p>La versione nuova si installa sopra a questa: progetti, foto, diario e collezione non si toccano. Un backup, prima, non fa mai male.</p><div className="riga capo"><button type="button" className="p" onClick={() => void faiBackup(() => {})}><HardDriveDownload size={17} />Fai un backup</button></div><p className="tenue">{ultimoBackup ? t('Ultimo backup {1}.', fa(ultimoBackup)) : 'Non ne hai ancora fatto uno da questo telefono.'}</p></section>
        <section><h2>Che cosa controllo</h2><p>Che il file abbia l’impronta SHA-256 pubblicata con la release, e che sia firmato come l’app che hai già. Poi è Android a chiederti se installarlo.</p>{links.changelog.enabled && <p><a href={links.changelog.url} target="_blank" rel="noopener noreferrer">Le novità di tutte le versioni</a></p>}</section>
      </div>
    </div>
  );
}
