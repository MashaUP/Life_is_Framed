// Una riga che si scosta con il dito e scopre i suoi pulsanti. Scorrere non esegue niente: si tocca il pulsante, oppure la riga torna al suo posto. Vale ovunque allo stesso modo: verso sinistra si elimina, verso destra il resto.
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { FERMO, sulBordo, VELOCE, zittisciClic } from './gesti.ts';
import { vibra } from './tatto.ts';
import { preferenze, useStabile } from './usa.ts';

export interface VoceRiga { nome: string; icona: ReactNode; fai: () => void; pericolo?: boolean }
/** Una sola riga aperta alla volta, in tutta l'app. */
const APERTA = 'lif:riga-aperta', LARGO = 76;

export function RigaScorre({ sinistra = [], destra = [], children, className = '' }: { /** Si scoprono scorrendo verso sinistra. */ sinistra?: readonly VoceRiga[]; /** Si scoprono scorrendo verso destra. */ destra?: readonly VoceRiga[]; children: ReactNode; className?: string }): ReactElement {
  const io = useId(), r = useRef<HTMLDivElement>(null), sopra = useRef<HTMLDivElement>(null), [aperta, set] = useState<-1 | 0 | 1>(0), quanto = (v: -1 | 0 | 1): number => (v < 0 ? -sinistra.length * LARGO : v > 0 ? destra.length * LARGO : 0);
  const posa = (x: number, morbida: boolean): void => { const e = sopra.current; if (e) { e.style.transition = morbida ? '' : 'none'; e.style.transform = x ? `translateX(${x}px)` : ''; } }, metti = useStabile((v: -1 | 0 | 1): void => { posa(quanto(v), true); set(v); if (v) { vibra('aggancio'); document.dispatchEvent(new CustomEvent(APERTA, { detail: io })); } });
  // Si richiude quando se ne apre un'altra, o toccando fuori
  useEffect(() => { if (!aperta) return; const altra = (e: Event): void => { if ((e as CustomEvent<string>).detail !== io) metti(0); }, fuori = (e: Event): void => { if (!r.current?.contains(e.target as Node)) metti(0); }; document.addEventListener(APERTA, altra); document.addEventListener('pointerdown', fuori, true); document.addEventListener('scroll', fuori, true); return () => { document.removeEventListener(APERTA, altra); document.removeEventListener('pointerdown', fuori, true); document.removeEventListener('scroll', fuori, true); }; }, [aperta, io, metti]);
  const giu = (e: React.PointerEvent<HTMLElement>): void => {
    if (e.pointerType === 'mouse' || !e.isPrimary || !preferenze().gesti.scorri || sulBordo(e.clientX)) return; const campo = (e.target as HTMLElement).closest('input, textarea, select, .presa'); if (campo && (campo === document.activeElement || campo.matches('.presa, [type=range], [type=color]'))) return; /* mentre si scrive, il dito muove il cursore */ const x0 = e.clientX, y0 = e.clientY, id = e.pointerId, da = quanto(aperta); let dx = 0, suo = false, prima = { x: x0, t: e.timeStamp }, v = 0;
    const muovi = (q: PointerEvent): void => { if (q.pointerId !== id) return; dx = q.clientX - x0; if (!suo) { if (Math.abs(q.clientY - y0) > FERMO && Math.abs(q.clientY - y0) > Math.abs(dx)) { fine(q); return; } if (Math.abs(dx) < FERMO) return; suo = true; try { sopra.current?.setPointerCapture(id); } catch { /* già alzato */ } } const t = q.timeStamp - prima.t; if (t > 24) { v = (q.clientX - prima.x) / t; prima = { x: q.clientX, t: q.timeStamp }; } const x = da + dx, min = quanto(-1), max = quanto(1); posa(x < min ? min + (x - min) * 0.25 : x > max ? max + (x - max) * 0.25 : x, false); },
      fine = (q: PointerEvent): void => { if (q.pointerId !== id) return; removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('pointercancel', fine); if (!suo) return; zittisciClic(q); const x = da + dx, verso = v < -VELOCE ? -1 : v > VELOCE ? 1 : 0; metti(q.type === 'pointercancel' ? aperta : verso ? ((da && Math.sign(da) !== verso) ? 0 : quanto(verso) ? verso : 0) : x < quanto(-1) / 2 ? -1 : x > quanto(1) / 2 ? 1 : 0); };
    addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('pointercancel', fine);
  };
  // I pulsanti scoperti sono doppioni di quelli che la riga ha già: chi usa la tastiera o un lettore dello schermo trova solo i primi
  const lato = (l: readonly VoceRiga[], quale: -1 | 1): ReactElement | null => (l.length ? <div className={`sotto-riga ${quale < 0 ? 'fine' : 'inizio'}`} aria-hidden="true">{l.map((x) => <button key={x.nome} type="button" tabIndex={-1} className={x.pericolo ? 'pericolo' : undefined} style={{ width: LARGO }} onClick={() => { metti(0); x.fai(); }}>{x.icona}<span>{x.nome}</span></button>)}</div> : null);
  return <div ref={r} className={`riga-scorre${aperta ? ' aperta' : ''} ${className}`}>{lato(destra, 1)}{lato(sinistra, -1)}<div ref={sopra} className="sopra-riga" onPointerDown={giu}>{children}</div></div>;
}
