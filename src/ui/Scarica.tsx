// Sul sito: da dove si scarica l'app per Android, come si installa e che cosa fa in più. Dentro l'app questa pagina porta agli aggiornamenti.
import { useEffect, useState, type ReactElement } from 'react';
import { Copy, Download, ExternalLink, FileCheck2, HardDriveDownload, Share2 } from 'lucide-react';
import { APK, FILE_APK, IMPRONTA_APK } from '../servizi/aggiornamenti.ts';
import { nativo } from '../servizi/piattaforma.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { Attesa } from './comuni.tsx';
import { faiBackup } from './copie.ts';
import { Disegno } from './disegno.tsx';
import { vai } from './percorso.ts';
import './impostazioni/impostazioni.css';

const android = /Android/i.test(navigator.userAgent), mela = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function Scarica(): ReactElement {
  const [lavora, setLavora] = useState(''), qui = `${location.origin}${location.pathname}#/scarica`; useEffect(() => { if (nativo) vai('/impostazioni/aggiornamenti', true); }, []);
  if (nativo) return <Attesa />;
  const manda = async (): Promise<void> => { try { if (navigator.share) await navigator.share({ title: 'Life is Framed', url: qui }); else { await navigator.clipboard.writeText(qui); avvisa('Indirizzo copiato: aprilo dal telefono'); } } catch (e) { if ((e as Error).name !== 'AbortError') segnalaErrore(e, 'Non riesco a copiare.'); } };
  return (
    <div className="pagina-area scarica">
      <header className="testata"><div><h1>L’app per Android</h1><p>La stessa app del sito, in un file APK. Gratis, senza account e senza pubblicità.</p></div></header>
      <section className="scarica-ora"><Disegno chiave="telefono" lato={120} spessore={3.6} />
        <div><h2>Scarica l’APK</h2><p>È sempre quello dell’ultima versione pubblicata. Serve Android 7 o più recente.</p>
          <div className="riga capo"><a className={`p grande${mela ? '' : ' primo'}`} href={FILE_APK} rel="noopener"><Download size={20} />Scarica l’APK</a><a className="p" href={APK} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />Pagina della release</a></div>
          {mela ? <p className="tenue">Su iPhone e iPad un APK non si installa. Apri il menu Condividi di Safari e scegli «Aggiungi alla schermata Home»: funziona anche senza rete.</p> : !android && <p className="tenue">Va aperto da un telefono o da un tablet Android. <button type="button" className="link" onClick={() => void manda()}>{'share' in navigator ? <><Share2 size={14} /> Manda questa pagina al telefono</> : <><Copy size={14} /> Copia l’indirizzo di questa pagina</>}</button></p>}
          <p className="minuto">Se il file non parte, la versione è appena uscita e GitHub lo sta preparando: riprova tra qualche minuto.</p></div>
      </section>
      <div className="gruppi-impostazioni">
        <section><h2>Come si installa</h2><ol className="passi-scarica"><li><strong>Scarica il file</strong><span>Dal telefono, con il pulsante qui sopra.</span></li><li><strong>Aprilo</strong><span>La prima volta Android chiede di permettere l’installazione dal browser: consenti e torna indietro.</span></li><li><strong>Conferma</strong><span>Può chiederlo anche Play Protect, perché l’app non viene dal Play Store.</span></li></ol><p className="tenue">Per aggiornarla: Impostazioni › Aggiornamenti, dentro l’app. La versione nuova si installa sopra, e i dati restano.</p></section>
        <section><h2>Che cosa fa in più</h2><ul className="lista-punti"><li>Salva le immagini nella galleria del telefono</li><li>Compare nel menu «Condividi» delle foto</li><li>Apre con un tocco i file .lifeframed ricevuti in chat</li><li>Tieni premuta l’icona e cominci: una scena nuova, il diario, la collezione</li><li>Chiude il diario con l’impronta, se vuoi</li><li>Sulla schermata del telefono, la foto di questo giorno negli altri anni, se vuoi</li></ul></section>
        <section><h2>I tuoi dati non passano da soli</h2><p>Il sito e l’app hanno archivi separati. Fai un backup qui, poi aprilo nell’app: Impostazioni › Dati e backup › Ripristina.</p><p><button type="button" className="p" disabled={!!lavora} onClick={() => void faiBackup(setLavora)}><HardDriveDownload size={17} />Fai un backup</button></p>{lavora && <p className="tenue" role="status">{lavora}</p>}</section>
        <section><h2>Per controllare il file</h2><p>Accanto all’APK c’è la sua impronta SHA-256. Prendi l’app solo da qui: è l’unico posto da cui esce.</p><p><a href={IMPRONTA_APK} rel="noopener"><FileCheck2 size={16} style={{ display: 'inline-block', verticalAlign: '-3px' }} /> Impronta SHA-256</a></p></section>
      </div>
    </div>
  );
}
