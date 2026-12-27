// Il guscio: sei aree, un solo menu. Ogni area si carica quando serve, l'editor occupa tutto lo schermo.
import { Component, lazy, Suspense, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { Settings } from 'lucide-react';
import { inParole } from '../dati/backup.ts';
import { ascolta } from '../dati/db.ts';
import { programmaPulizia } from '../dati/progetti.ts';
import { avviaServiceWorker, installaAggiornamento } from '../servizi/aggiornamenti.ts';
import { annota, report } from '../servizi/diagnostica.ts';
import { aggiornaLink } from '../servizi/link.ts';
import { avviaNativo } from '../servizi/nativo.ts';
import { avviaSecondaCopia } from '../servizi/seconda-copia.ts';
import { Avvisi, avvisa, conferma, Conferme, segnalaErrore } from './avvisi.tsx';
import { Attesa, leggiFoto } from './comuni.tsx';
import { Disegno, Giro, Marchio } from './disegno.tsx';
import { Home } from './Home.tsx';
import { daFoto } from './nuovi.ts';
import { usePercorso, vai } from './percorso.ts';
import { caricaLibreria, caricaPreferenze, preferenze, usePreferenze } from './usa.ts';

const PaginaEditor = lazy(() => import('./editor/Editor.tsx').then((m) => ({ default: m.PaginaEditor })));
const Progetti = lazy(() => import('./Progetti.tsx').then((m) => ({ default: m.Progetti })));
const Studio = lazy(() => import('./Studio.tsx').then((m) => ({ default: m.Studio })));
const Diario = lazy(() => import('./diario/Diario.tsx').then((m) => ({ default: m.Diario })));
const Libreria = lazy(() => import('./libreria/Libreria.tsx').then((m) => ({ default: m.Libreria })));
const Collezione = lazy(() => import('./collezione/Collezione.tsx').then((m) => ({ default: m.Collezione })));
const Impostazioni = lazy(() => import('./Impostazioni.tsx').then((m) => ({ default: m.Impostazioni })));
const Condivise = lazy(() => import('./Condivise.tsx').then((m) => ({ default: m.Condivise })));

/** Le sei aree. I disegni sono gli stessi che si usano nelle scene. */
export const AREE = [
  { v: '', nome: 'Home', disegno: 'casa' }, { v: 'editor', nome: 'Editor', disegno: 'fotocamera' }, { v: 'studio', nome: 'Studio', disegno: 'ciak' }, { v: 'diario', nome: 'Diario', disegno: 'quaderno' }, { v: 'libreria', nome: 'Libreria', disegno: 'forbici' }, { v: 'collezione', nome: 'Collezione', disegno: 'joypad' },
] as const;

export function App(): ReactElement {
  const p = usePercorso(), pref = usePreferenze(), area = p[0] ?? '', editor = area === 'progetto' && !!p[1], [nuova, setNuova] = useState(false);
  useEffect(() => {
    avviaServiceWorker((s) => { if (s === 'aggiornato') setNuova(true); else if (s === 'pronto') avvisa('Pronto anche senza connessione'); });
    avviaNativo((e) => segnalaErrore(e));
    programmaPulizia(30_000, annota);
    void avviaSecondaCopia({
      accesa: () => preferenze().secondaCopia,
      chiedi: (m) => conferma({ titolo: 'C’è una copia dei tuoi dati', testo: `L’archivio dell’app è vuoto, ma il ${new Date(m.creato).toLocaleDateString('it', { day: 'numeric', month: 'long' })} alle ${new Date(m.creato).toLocaleTimeString('it', { hour: '2-digit', minute: '2-digit' })} ne è stata tenuta una copia: ${inParole(m.conteggi)}. Vuoi riprendere da lì? Se rimandi, la copia resta finché non cominci qualcosa di nuovo.`, si: 'Riprendi', no: 'Non ora' }),
      ripresa: async () => { await caricaPreferenze(); await caricaLibreria(); avvisa('I tuoi dati sono tornati'); },
    }).catch((e: unknown) => segnalaErrore(e, 'Non riesco a riprendere la copia dei dati.'));
    return ascolta((e) => { if (e === 'chiuso') avvisa('L’app è stata aggiornata in un’altra scheda: ricarica questa pagina.', { errore: true, azione: { nome: 'Ricarica', fai: () => location.reload() }, dura: 1e8 }); });
  }, []);
  // Una foto trascinata o incollata fuori dall'editor apre una scena nuova. E se cade nel posto sbagliato, il browser non esce dall'app per mostrarla.
  useEffect(() => {
    const immagini = (d: DataTransfer | null): File[] => [...(d?.files ?? [])].filter((x) => x.type.startsWith('image/')), conFile = (e: DragEvent): boolean => !e.defaultPrevented && !!e.dataTransfer?.types.includes('Files');
    const apri = (f: File[]): void => { if (!f.length || editor || document.querySelector('dialog[open]')) return; avvisa(f.length > 1 ? 'Importo le foto…' : 'Importo la foto…'); void leggiFoto(f).then((v) => (v.length ? daFoto(v) : undefined)).catch((e: unknown) => segnalaErrore(e)); };
    const sopra = (e: DragEvent): void => { if (conFile(e)) e.preventDefault(); }, giu = (e: DragEvent): void => { if (conFile(e)) { e.preventDefault(); apri(immagini(e.dataTransfer)); } };
    const incolla = (e: ClipboardEvent): void => { const f = immagini(e.clipboardData); if (f.length && !editor && !(e.target as HTMLElement).closest?.('input, textarea')) { e.preventDefault(); apri(f); } };
    addEventListener('dragover', sopra); addEventListener('drop', giu); addEventListener('paste', incolla);
    return () => { removeEventListener('dragover', sopra); removeEventListener('drop', giu); removeEventListener('paste', incolla); };
  }, [editor]);
  useEffect(() => { if (pref.rete) void aggiornaLink(); }, [pref.rete]);
  useEffect(() => { document.documentElement.classList.toggle('senza-animazioni', !pref.animazioni); }, [pref.animazioni]);
  useEffect(() => { document.title = editor ? 'Editor · Life is Framed' : `${AREE.find((a) => a.v === area)?.nome ?? (area === 'impostazioni' ? 'Impostazioni' : 'Life is Framed')} · Life is Framed`; }, [area, editor]);
  return (
    <div className={`guscio${editor ? ' senza-barra' : ' con-barra'}`}>
      {!editor && <Navigazione area={area === 'progetti' ? 'editor' : area} />}
      <main id="contenuto" tabIndex={-1} key={editor ? 'editor' : area}>
        {nuova && !editor && <div className="banda" role="status"><span>È pronta una versione nuova di Life is Framed.</span><button type="button" className="p piccolo primo" onClick={() => void installaAggiornamento()}>Ricarica e aggiorna</button></div>}
        <Guasto chiave={p.join('/')}>
          <Suspense fallback={<Attesa />}>
            {editor ? <PaginaEditor key={p[1]} id={p[1]!} pagina={Number(p[2]) || 0} /> : area === '' ? <Home /> : area === 'editor' || area === 'progetti' ? <Progetti /> : area === 'studio' ? <Studio /> : area === 'diario' ? <Diario /> : area === 'libreria' ? <Libreria /> : area === 'collezione' ? <Collezione /> : area === 'impostazioni' ? <Impostazioni /> : area === 'condivise' ? <Condivise /> : <Home />}
          </Suspense>
        </Guasto>
      </main>
      <Avvisi /><Conferme />
    </div>
  );
}

function Navigazione({ area }: { area: string }): ReactElement {
  return (
    <nav className="nav" aria-label="Aree">
      <a className="marchio" href="#/" aria-label="Life is Framed, vai alla Home"><Marchio lato={48} /></a>
      {AREE.map((a, i) => <a key={a.v} href={`#/${a.v}`} aria-current={area === a.v ? 'page' : undefined}><Giro seme={i + 2} /><Disegno chiave={a.disegno} lato={28} spessore={6.4} /><span>{a.nome}</span></a>)}
      <a className="fondo" href="#/impostazioni" aria-current={area === 'impostazioni' ? 'page' : undefined}><Giro seme={9} /><Settings size={23} strokeWidth={1.8} /><span>Impostazioni</span></a>
    </nav>
  );
}

/** Se una schermata si rompe, il resto dell'app continua a funzionare e i dati restano dove sono. */
class Guasto extends Component<{ children: ReactNode; chiave: string }, { errore: Error | null }> {
  override state = { errore: null as Error | null };
  static getDerivedStateFromError(errore: Error): { errore: Error } { return { errore }; }
  override componentDidCatch(e: Error): void { annota(e); }
  override componentDidUpdate(p: { chiave: string }): void { if (p.chiave !== this.props.chiave && this.state.errore) this.setState({ errore: null }); }
  override render(): ReactNode {
    const e = this.state.errore; if (!e) return this.props.children;
    const vecchia = /dynamically imported module|Importing a module/i.test(e.message);
    return <div className="invito"><div className="mano">{vecchia ? 'C’è una versione nuova' : 'Qualcosa si è rotto qui'}</div><p>{vecchia ? 'L’app è stata aggiornata mentre era aperta: ricarica la pagina per continuare.' : 'I tuoi progetti sono al sicuro nell’archivio. Ricarica la pagina; se succede ancora, manda il report.'}</p><div className="riga capo"><button type="button" className="p primo" onClick={() => location.reload()}>Ricarica</button><button type="button" className="p" onClick={() => void report().then((r) => navigator.clipboard.writeText(r)).then(() => avvisa('Report copiato'))}>Copia il report</button><button type="button" className="p vuoto" onClick={() => vai('/')}>Vai alla Home</button></div></div>;
  }
}
