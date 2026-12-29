// «Annulla» e «Ripeti», e il tempo che torna indietro: si tiene premuto «Annulla» e si trascina, la scena si riavvolge sotto gli occhi. Lasciando senza trascinare si apre l'elenco dei passi.
import { useEffect, useRef, useState, type PointerEvent as Punta, type ReactElement } from 'react';
import { Redo2, Rewind, Undo2 } from 'lucide-react';
import { limita } from '../../nucleo/geometria.ts';
import { ora, t } from '../../nucleo/lingue.ts';
import { attesaLunga, ditaMie, FERMO } from '../gesti.ts';
import { vibra } from '../tatto.ts';
import { preferenze } from '../usa.ts';
import { segnaUso } from '../usi.ts';
import { useEditore, useStato, type Editore } from './stato.ts';

/** Va a un passo mostrando la pagina dove è successa la cosa che si disfa: riavvolgendo si guarda sempre nel posto giusto. */
function vaiMostrando(ed: Editore, i: number): void { const p = ed.storia.posizione; if (i !== p) ed.vaiA(i, { zitto: true, dove: ed.storia.elenco[i < p ? i + 1 : i]!.stato.indice }); }
export const apriPassi = (ed: Editore): void => ed.imposta(ed.telefono ? { foglio: 'cronologia' } : { scheda: 'cronologia' });

export function Annulla(): ReactElement {
  const ed = useEditore(); useStato((s) => s.passo); useStato((s) => s.passi); const [tiene, setTiene] = useState(false), s = useRef<{ timer: ReturnType<typeof setTimeout> | undefined; lungo: boolean }>({ timer: undefined, lungo: false }); useEffect(() => () => clearTimeout(s.current.timer), []);
  const giu = (e: Punta<HTMLButtonElement>): void => {
    if (e.button || !e.isPrimary || !preferenze().gesti.lungo) return; const b = e.currentTarget, id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let da = x0, i0 = 0, mosso = false, aperto = false; s.current.lungo = false; b.setPointerCapture(id);
    s.current.timer = setTimeout(() => { aperto = true; s.current.lungo = true; i0 = ed.storia.posizione; da = x0; vibra('lungo'); segnaUso('riavvolgi'); setTiene(true); }, attesaLunga());
    const muovi = (q: PointerEvent): void => {
      if (q.pointerId !== id) return; if (!aperto) { if (Math.hypot(q.clientX - x0, q.clientY - y0) > FERMO) clearTimeout(s.current.timer); return; } const dx = q.clientX - da; if (!mosso && Math.abs(dx) < FERMO) return; mosso = true;
      // Tutta la storia sta tra il pulsante e il bordo sinistro: poche mosse, passi larghi
      const n = ed.storia.elenco.length, largo = limita((da - 16) / Math.max(1, i0), 5, 26), i = limita(i0 + Math.round(dx / largo), 0, n - 1); if (i !== ed.storia.posizione) { vibra('passo'); vaiMostrando(ed, i); }
    };
    const fine = (q: PointerEvent): void => {
      if (q.pointerId !== id) return; clearTimeout(s.current.timer); b.removeEventListener('pointermove', muovi); b.removeEventListener('pointerup', fine); b.removeEventListener('pointercancel', fine); if (!aperto) return; setTiene(false); setTimeout(() => { s.current.lungo = false; }, 80);
      if (!mosso && q.type === 'pointerup') apriPassi(ed); else if (ed.storia.posizione !== i0) { const n = ed.storia.elenco[ed.storia.posizione]!.nome; ed.di(ed.storia.posizione ? t('Tornato a: {1}', n) : 'Tornato all’inizio'); }
    };
    b.addEventListener('pointermove', muovi); b.addEventListener('pointerup', fine); b.addEventListener('pointercancel', fine);
  };
  return (
    <>
      <button ref={ditaMie} type="button" className="pi" data-guida="annulla" aria-label={t('Annulla¦passo')} title={ed.storia.puoAnnullare ? `Annulla: ${ed.storia.prossimoAnnulla}` : 'Niente da annullare'} disabled={!ed.storia.puoAnnullare && !tiene} onPointerDown={giu} onContextMenu={(e) => e.preventDefault()} onClick={() => { if (!s.current.lungo) ed.annulla(); }}><Undo2 size={19} /></button>
      <button type="button" className="pi" aria-label="Ripeti" title={ed.storia.puoRipetere ? `Ripeti: ${ed.storia.prossimoRipeti}` : 'Niente da ripetere'} disabled={!ed.storia.puoRipetere} onClick={() => ed.ripeti()}><Redo2 size={19} /></button>
      {tiene && <Nastro />}
    </>
  );
}

/** Il nastro in cima alla scena: dove si è arrivati, che cosa si sta disfacendo, e le righe di un vecchio videoregistratore. */
function Nastro(): ReactElement {
  const ed = useEditore(), i = useStato((s) => s.passo), n = useStato((s) => s.passi), x = ed.storia.elenco[i]!;
  return <div className="nastro-passi" role="status"><span className="righe-nastro" aria-hidden="true" /><div className="etichetta-nastro"><Rewind size={18} /><span className="taglia">{i ? x.nome : 'L’inizio'}</span><time className="minuto">{ora(x.quando)}</time></div><i className="corsa-nastro"><b style={{ width: `${(i / Math.max(1, n - 1)) * 100}%` }} /></i><p className="minuto">Trascina a sinistra per tornare indietro. Lascia per l’elenco dei passi.</p></div>;
}
