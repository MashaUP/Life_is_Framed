// Il «+»: tutto ciò che si può cominciare, da qualunque schermata. E «Una riga al volo», che finisce nella pagina di oggi senza aprirla.
import { useState, type ReactElement } from 'react';
import { BookOpen, Gamepad2, Images, ImagePlus, LayoutTemplate, PenLine, Sparkles } from 'lucide-react';
import { oggi, scriviAlVolo } from '../dati/ricordi.ts';
import { t } from '../nucleo/lingue.ts';
import { avvisa, segnalaErrore } from './avvisi.tsx';
import { avviaCoda } from './coda.ts';
import { Area, Campo, FilaFoto, Finestra, ScegliFoto } from './comuni.tsx';
import { daFoto } from './nuovi.ts';
import { vai } from './percorso.ts';
import { usePreferenze } from './usa.ts';

export default function Nuovo({ chiudi, volo = false }: { chiudi: () => void; /** Apre subito «Una riga al volo». */ volo?: boolean }): ReactElement {
  const [scrive, setScrive] = useState(volo), { assistente } = usePreferenze(), va = (dove: string) => (): void => { chiudi(); vai(dove); };
  if (scrive) return <AlVolo chiudi={chiudi} />;
  return (
    <Finestra titolo="Che cosa cominci?" stretta chiudi={chiudi}>
      <div className="comincia nuovo">
        <ScegliFoto piu scatta className="passo-rapido" dopo={async (v) => { chiudi(); await daFoto(v); }}><ImagePlus size={22} />Una scena da una foto</ScegliFoto>
        <ScegliFoto piu className="passo-rapido" dopo={async (v) => { chiudi(); await avviaCoda(v); }}><Images size={22} />Più foto, una dopo l’altra</ScegliFoto>
        {assistente.acceso && <button type="button" className="passo-rapido" onClick={va('/assistente/foto')}><Sparkles size={22} />Tante foto con l’assistente</button>}
        <button type="button" className="passo-rapido" onClick={() => setScrive(true)}><PenLine size={22} />Una riga al volo</button>
        <button type="button" className="passo-rapido" onClick={va('/diario/pagine/nuova')}><BookOpen size={22} />Una pagina di diario</button>
        <button type="button" className="passo-rapido" onClick={va('/collezione?nuovo')}><Gamepad2 size={22} />Un gioco nella Collezione</button>
        <button type="button" className="passo-rapido" onClick={va('/studio')}><LayoutTemplate size={22} />Da un modello, nello Studio</button>
      </div>
    </Finestra>
  );
}

/** Una riga e qualche foto, in fondo alla pagina di oggi. Se la pagina non c'è ancora, nasce adesso. */
function AlVolo({ chiudi }: { chiudi: () => void }): ReactElement {
  const [testo, setTesto] = useState(''), [foto, setFoto] = useState<string[]>([]), [salva, setSalva] = useState(false), vuota = !testo.trim() && !foto.length;
  const fai = async (): Promise<void> => { if (vuota) return; setSalva(true); try { const id = await scriviAlVolo(testo.trim(), foto, oggi()); chiudi(); avvisa('Scritto nella pagina di oggi', { chiave: 'al-volo', azione: { nome: 'Aprila', fai: () => vai(`/diario/pagine/${id}`) } }); } catch (e) { segnalaErrore(e); setSalva(false); } };
  return (
    <Finestra titolo="Una riga al volo" stretta nome="al-volo" chiudi={chiudi} piede={<><button type="button" className="p vuoto" onClick={chiudi}>Annulla</button><button type="button" className="p primo" disabled={vuota || salva} aria-busy={salva} onClick={() => void fai()}>Scrivi nel diario</button></>}>
      <div className="colonna"><Campo nome="Che cosa vuoi ricordare di oggi?"><Area value={testo} data-primo rows={3} placeholder={t('Oggi…')} maxLength={4000} onChange={(e) => setTesto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void fai(); } }} /></Campo><FilaFoto nome="Foto" foto={foto} cambia={(l) => setFoto([...l])} /><p className="minuto">Finisce in fondo alla pagina di oggi. Se non c’è ancora, la creo io.</p></div>
    </Finestra>
  );
}
