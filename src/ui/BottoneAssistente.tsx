// Il pulsante dell'assistente sul telefono. Si trascina dove non copre niente e si ferma sul lato più vicino; il posto si ricorda. Senza trascinare lo si sceglie in Impostazioni › Con le dita.
import { useRef, useState, type PointerEvent as Punta, type ReactElement } from 'react';
import { Sparkles } from 'lucide-react';
import { limita } from '../nucleo/geometria.ts';
import { apriAssistente, useNovita } from './assistente/porta.ts';
import { ditaMie, FERMO } from './gesti.ts';
import { vibra } from './tatto.ts';
import { cambiaPreferenze, usePreferenze } from './usa.ts';

const LATO = 54, MARGINE = 14;
export function BottoneAssistente(): ReactElement {
  const { postoAssistente: posto } = usePreferenze(), nuove = useNovita(), [ora, set] = useState<{ x: number; y: number } | null>(null), mosso = useRef(false);
  const giu = (e: Punta<HTMLButtonElement>): void => {
    if (e.button || !e.isPrimary) return; const b = e.currentTarget, r = b.getBoundingClientRect(), id = e.pointerId, x0 = e.clientX, y0 = e.clientY; mosso.current = false;
    const dove = (q: PointerEvent): { x: number; y: number } => ({ x: limita(r.left + q.clientX - x0, 4, innerWidth - LATO - 4), y: limita(r.top + q.clientY - y0, 60, innerHeight - LATO - 74) }), muovi = (q: PointerEvent): void => { if (q.pointerId !== id) return; if (!mosso.current) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < FERMO) return; mosso.current = true; b.setPointerCapture(id); vibra('lungo'); } set(dove(q)); };
    const fine = (q: PointerEvent): void => { if (q.pointerId !== id) return; b.removeEventListener('pointermove', muovi); b.removeEventListener('pointerup', fine); b.removeEventListener('pointercancel', fine); set(null); if (!mosso.current) return; setTimeout(() => { mosso.current = false; }, 60); if (q.type === 'pointercancel') return; const d = dove(q); vibra('aggancio'); cambiaPreferenze({ postoAssistente: { x: d.x + LATO / 2 < innerWidth / 2 ? 0 : 1, y: d.y / Math.max(1, innerHeight - LATO) } }); };
    b.addEventListener('pointermove', muovi); b.addEventListener('pointerup', fine); b.addEventListener('pointercancel', fine);
  };
  const stile = ora ? { left: ora.x, top: ora.y, right: 'auto', bottom: 'auto', transition: 'none' } : posto ? { ...(posto.x < 0.5 ? { left: `calc(${MARGINE}px + var(--sicuro-sx))`, right: 'auto' } : {}), top: `clamp(calc(60px + var(--sicuro-su)), ${(posto.y * 100).toFixed(2)}dvh, calc(100dvh - ${LATO + 74}px - var(--sicuro-giu)))`, bottom: 'auto' } : undefined;
  return <button ref={ditaMie} type="button" className="apri-ai" data-spostato={posto ? true : undefined} style={stile} aria-label="Apri l’assistente" title="Assistente" onPointerDown={giu} onClick={() => { if (!mosso.current) apriAssistente(true); }}><Sparkles size={24} />{nuove > 0 && <i className="pallino" role="status" aria-label="C’è una bozza pronta" />}</button>;
}
