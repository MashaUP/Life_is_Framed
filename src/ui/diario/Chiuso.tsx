// La porta del Diario. Chi la trova chiusa vede solo questa schermata; chi ha il codice, o lo sblocco del telefono, entra.
import { useEffect, useRef, useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { KeyRound, Lock, LockOpen, Smartphone } from 'lucide-react';
import type { DiarioChiuso } from '../../dati/tipi-dati.ts';
import { data, t } from '../../nucleo/lingue.ts';
import { nativo } from '../../servizi/piattaforma.ts';
import { apriPorta, attesaCodice, ATTESA_DIMENTICATO, chiudiPorta, impronta, provaCodice, saleNuovo, siPuoChiudere, siPuoTogliere } from '../../servizi/serratura.ts';
import { nascondiSchermo, sbloccaTelefono } from '../../servizi/telefono.ts';
import { avvisa, chiediTesto, conferma, segnalaErrore } from '../avvisi.tsx';
import { Disegno } from '../disegno.tsx';
import { cambiaPreferenze, usePreferenze, useSerrato } from '../usa.ts';
import './chiuso.css';

const quando = (ms: number): string => data(new Date(ms), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function Porta({ children }: { children: ReactNode }): ReactElement {
  const chiuso = useSerrato(), { diarioChiuso: x } = usePreferenze(), attiva = !!x;
  // Con la porta attiva, il Diario non si vede nemmeno nell'elenco delle app aperte
  useEffect(() => { if (!attiva) return; nascondiSchermo(true); return () => nascondiSchermo(false); }, [attiva]);
  return chiuso && x ? <Soglia x={x} /> : <>{children}</>;
}

/** Entrati: se intanto qualcuno aveva chiesto di togliere il codice, la richiesta cade e si dice. */
function dentro(x: DiarioChiuso): void { if (!x.dimenticato) return; const { dimenticato, ...resto } = x; cambiaPreferenze({ diarioChiuso: resto }); avvisa(t('Il {1} qualcuno aveva chiesto di togliere il codice. Ho annullato la richiesta.', quando(dimenticato)), { dura: 12_000 }); }

function Soglia({ x }: { x: DiarioChiuso }): ReactElement {
  const [codice, set] = useState(''), [dice, setDice] = useState(''), [prova, setProva] = useState(false), [aspetta, setAspetta] = useState(attesaCodice()), campo = useRef<HTMLInputElement>(null), chiesto = useRef(false);
  useEffect(() => { if (!aspetta) return; const n = setInterval(() => setAspetta(attesaCodice()), 500); return () => clearInterval(n); }, [aspetta]);
  const sblocca = async (): Promise<void> => { setProva(true); try { const r = await sbloccaTelefono(t('Apri il diario'), t('Life is Framed')); if (r === 'si') { apriPorta(); dentro(x); } else setDice(r === 'manca' ? t('Questo telefono non ha più un blocco schermo: rimettilo, oppure togli la chiusura qui sotto.') : ''); } catch (e) { segnalaErrore(e); } finally { setProva(false); } };
  // Con lo sblocco del telefono si chiede subito, una volta sola: di solito chi arriva qui vuole entrare
  useEffect(() => { if (x.modo === 'telefono' && !chiesto.current) { chiesto.current = true; void sblocca(); } });
  const invia = async (e: FormEvent): Promise<void> => {
    e.preventDefault(); if (!codice || prova || aspetta) return; setProva(true);
    try { if (await provaCodice(codice)) { dentro(x); return; } set(''); setDice(t('Non è questo.')); setAspetta(attesaCodice()); campo.current?.focus(); } catch (y) { segnalaErrore(y); } finally { setProva(false); }
  };
  const dimenticato = async (): Promise<void> => { if (await conferma({ titolo: 'Hai dimenticato il codice?', testo: 'Puoi toglierlo, ma solo tra un giorno: così non può farlo chi ha preso in mano il telefono un momento. Niente va perso.', si: 'Chiedi di toglierlo' })) cambiaPreferenze({ diarioChiuso: { ...x, dimenticato: Date.now() } }); };
  return (
    <section className="soglia" aria-labelledby="soglia-titolo"><Disegno chiave="diario-chiuso" lato={104} spessore={4.2} /><h2 id="soglia-titolo">Il diario è chiuso</h2>
      {x.modo === 'telefono' ? <button type="button" className="p primo" disabled={prova} onClick={() => void sblocca()}><LockOpen size={18} />Sblocca</button>
        : <form onSubmit={(e) => void invia(e)}><input ref={campo} type="password" className="testo" autoComplete="off" aria-label="Codice" aria-describedby="soglia-dice" value={codice} disabled={prova || aspetta > 0} onChange={(e) => { set(e.target.value); setDice(''); }} autoFocus /><button type="submit" className="p primo" disabled={!codice || prova || aspetta > 0}><LockOpen size={18} />Apri</button></form>}
      <p id="soglia-dice" className="tenue" role="status">{aspetta ? t('Troppi tentativi: riprova tra {1} secondi.', aspetta) : dice}</p>
      {siPuoTogliere(x) ? <button type="button" className="p" onClick={() => { cambiaPreferenze({ diarioChiuso: null }); avvisa('Il diario non è più chiuso'); }}>Togli la chiusura</button> : x.dimenticato ? <p className="tenue">{t('Potrai togliere la chiusura il {1}.', quando(x.dimenticato + ATTESA_DIMENTICATO))}</p> : <button type="button" className="link" onClick={() => void dimenticato()}>{x.modo === 'codice' ? 'Ho dimenticato il codice' : 'Non riesco a sbloccare'}</button>}
    </section>
  );
}

/** Le stesse cose in Impostazioni: accendere, cambiare, togliere. */
export function ChiudiDiario(): ReactElement {
  const { diarioChiuso: x } = usePreferenze(), chiuso = useSerrato();
  const conCodice = async (): Promise<void> => {
    try {
      const a = await chiediTesto('Scegli un codice', '', { nome: 'Codice', segreto: true, si: 'Avanti', testo: 'Almeno quattro lettere o numeri. Se lo dimentichi, potrai toglierlo dopo un giorno.' }); if (!a) return; if ([...a].length < 4) { avvisa('È troppo corto: servono almeno quattro caratteri.'); return; }
      const b = await chiediTesto('Riscrivi il codice', '', { nome: 'Codice', segreto: true, si: 'Chiudi il diario' }); if (b === null) return; if (a !== b) { avvisa('I due codici non sono uguali: non ho cambiato niente.'); return; }
      const sale = saleNuovo(); apriPorta(); cambiaPreferenze({ diarioChiuso: { modo: 'codice', sale, impronta: await impronta(a, sale) } }); avvisa('Da adesso il diario si apre con il codice');
    } catch (e) { segnalaErrore(e); }
  };
  const conTelefono = async (): Promise<void> => { try { const r = await sbloccaTelefono(t('Chiudi il diario'), t('Serve una volta, per essere sicuri che funzioni')); if (r === 'manca') { avvisa('Il telefono non ha un blocco schermo: impostane uno, oppure usa un codice.'); return; } if (r !== 'si') return; apriPorta(); cambiaPreferenze({ diarioChiuso: { modo: 'telefono', sale: '', impronta: '' } }); avvisa('Da adesso il diario si apre con lo sblocco del telefono'); } catch (e) { segnalaErrore(e); } };
  const togli = async (): Promise<void> => { if (await conferma({ titolo: 'Togliere la chiusura?', testo: 'Il diario si aprirà come tutto il resto.', si: 'Togli' })) cambiaPreferenze({ diarioChiuso: null }); };
  return (
    <section><h2>{t('Diario chiuso¦sezione')}</h2><p>Pagine, ricordi, luoghi, linea del tempo e ricordi di gioco si aprono solo con {nativo ? 'lo sblocco del telefono o un codice' : 'un codice'}. Si richiudono da soli un minuto dopo che hai lasciato l’app.</p>
      {!siPuoChiudere() ? <p className="tenue">Questo browser non lo permette qui.</p> : !x ? <div className="riga capo">{nativo && <button type="button" className="p" onClick={() => void conTelefono()}><Smartphone size={17} />Con lo sblocco del telefono</button>}<button type="button" className="p" onClick={() => void conCodice()}><KeyRound size={17} />Con un codice</button></div>
        : chiuso ? <p><a className="p" href="#/diario"><LockOpen size={17} />Apri il diario per cambiare</a></p>
          : <div className="riga capo"><button type="button" className="p" onClick={() => { chiudiPorta(); avvisa('Il diario è chiuso'); }}><Lock size={17} />Chiudi adesso</button>{x.modo === 'codice' && <button type="button" className="p" onClick={() => void conCodice()}><KeyRound size={17} />Cambia codice</button>}<button type="button" className="p vuoto" onClick={() => void togli()}>Togli la chiusura</button></div>}
      <p className="tenue">Ferma chi dà un’occhiata, non chi sa dove cercare: i dati non sono cifrati, e un backup si legge senza codice. I progetti, anche cartoline e album, restano visibili nell’Editor.</p></section>
  );
}
