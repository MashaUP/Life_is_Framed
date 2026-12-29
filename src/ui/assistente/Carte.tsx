// Scegliere tra tante foto come da un mazzo di carte: a destra si tiene, a sinistra si salta. I due pulsanti in basso, e le frecce, fanno lo stesso. Le foto saltate restano dove sono: qui si decide solo quali usare.
import { useRef, useState, type KeyboardEvent as Tasto, type PointerEvent as Punta, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { Check, Undo2, X } from 'lucide-react';
import { t, tn } from '../../nucleo/lingue.ts';
import type { Id } from '../../nucleo/tipi.ts';
import { PostoAvvisi } from '../avvisi.tsx';
import { Foto, type FotoLetta } from '../comuni.tsx';
import { FERMO, VELOCE } from '../gesti.ts';
import { vibra } from '../tatto.ts';
import { conMovimento, useModale, useStabile } from '../usa.ts';
import './carte.css';

export function Carte({ foto, chiudi, dopo }: { foto: readonly FotoLetta[]; chiudi: () => void; dopo: (tenute: ReadonlySet<Id>) => void }): ReactElement {
  const r = useRef<HTMLDialogElement>(null), carta = useRef<HTMLDivElement>(null), parte = useRef(false), [scelte, set] = useState<readonly boolean[]>([]); useModale(r);
  const i = scelte.length, ora = foto[i], poi = foto[i + 1], tenute = foto.filter((_, k) => scelte[k]);
  const decidi = useStabile((si: boolean): void => {
    const e = carta.current; if (!e || parte.current) return; vibra(si ? 'fatto' : 'passo'); const fine = (): void => { parte.current = false; set([...scelte, si]); }; if (!conMovimento()) { fine(); return; }
    parte.current = true; e.dataset.verso = si ? 'si' : 'no'; e.style.setProperty('--quanto', '1'); const a = e.animate([{ transform: e.style.transform || 'none' }, { transform: `translateX(${si ? 120 : -120}vw) rotate(${si ? 22 : -22}deg)` }], { duration: 230, easing: 'ease-in', fill: 'forwards' }); a.onfinish = fine; a.oncancel = fine;
  }), torna = useStabile((): void => { if (!scelte.length || parte.current) return; vibra('passo'); set(scelte.slice(0, -1)); });
  const giu = (e: Punta<HTMLDivElement>): void => {
    if (e.button || !e.isPrimary || parte.current) return; const el = e.currentTarget, id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let mosso = false, u = { x: x0, t: e.timeStamp }, v = 0; el.setPointerCapture(id);
    const muovi = (q: PointerEvent): void => { if (q.pointerId !== id) return; const dx = q.clientX - x0; if (!mosso && Math.hypot(dx, q.clientY - y0) < FERMO) return; mosso = true; const dt = q.timeStamp - u.t; if (dt > 24) { v = (q.clientX - u.x) / dt; u = { x: q.clientX, t: q.timeStamp }; } el.classList.add('in-mano'); el.dataset.verso = dx > 0 ? 'si' : 'no'; el.style.setProperty('--quanto', String(Math.min(1, Math.abs(dx) / (el.offsetWidth * 0.3)))); el.style.transform = `translate(${dx}px, ${(q.clientY - y0) * 0.35}px) rotate(${dx / 22}deg)`; };
    const fine = (q: PointerEvent): void => { if (q.pointerId !== id) return; el.removeEventListener('pointermove', muovi); el.removeEventListener('pointerup', fine); el.removeEventListener('pointercancel', fine); el.classList.remove('in-mano'); if (!mosso) return; const dx = q.clientX - x0; if (q.type === 'pointerup' && (Math.abs(dx) > el.offsetWidth * 0.28 || (Math.abs(v) > VELOCE && Math.abs(dx) > 30 && Math.sign(v) === Math.sign(dx)))) { decidi(dx > 0); return; } el.style.transform = ''; el.style.setProperty('--quanto', '0'); };
    el.addEventListener('pointermove', muovi); el.addEventListener('pointerup', fine); el.addEventListener('pointercancel', fine);
  };
  const tasto = (e: Tasto): void => { if (e.key === 'ArrowRight') { e.preventDefault(); decidi(true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); decidi(false); } else if (e.key === 'Backspace' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z')) { e.preventDefault(); torna(); } };
  return createPortal(
    <dialog ref={r} className="carte" aria-label="Scegli le foto da tenere" onKeyDown={tasto} onCancel={(e) => { e.preventDefault(); chiudi(); }}>
      <header><p role="status">{ora ? t('Foto {1} di {2}', i + 1, foto.length) : 'Finite'} <span className="minuto">{tn(tenute.length, 'una tenuta', '{1} tenute')}</span></p><button type="button" className="pi" aria-label="Chiudi" onClick={chiudi}><X size={22} /></button></header>
      {ora ? <>
        <div className="mazzo-foto">
          {poi && <div key={poi.id} className="carta sotto" aria-hidden="true"><Foto id={poi.id} alt="" intera /></div>}
          <div key={ora.id} ref={carta} className="carta" onPointerDown={giu}><Foto id={ora.id} alt={ora.nome} intera /><span className="timbro-si mano" aria-hidden="true">La tengo</span><span className="timbro-no mano" aria-hidden="true">La salto</span></div>
        </div>
        <footer><button type="button" className="tondo no" onClick={() => decidi(false)}><X size={26} /><span>Salta</span></button><button type="button" className="tondo indietro" disabled={!i} onClick={torna}><Undo2 size={20} /><span>Torna</span></button><button type="button" className="tondo si" data-primo onClick={() => decidi(true)}><Check size={26} /><span>Tieni</span></button></footer>
      </> : <div className="mazzo-foto finito"><p className="mano">{tenute.length ? tn(tenute.length, 'Ne hai tenuta una', 'Ne hai tenute {1}') : 'Non ne hai tenuta nessuna'}</p><p className="tenue">Quelle saltate restano tra le tue foto: escono solo da questo lavoro.</p>
        <div className="riga capo"><button type="button" className="p" onClick={torna}><Undo2 size={17} />Torna all’ultima</button><button type="button" className="p primo" data-primo disabled={!tenute.length} onClick={() => { dopo(new Set(tenute.map((f) => f.id))); chiudi(); }}><Check size={17} />Usa queste</button></div></div>}
      <PostoAvvisi />
    </dialog>, document.body);
}
