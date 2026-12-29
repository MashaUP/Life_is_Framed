// Il pannello che sale dal basso, uguale per cassetti, proprietà, livelli e assistente. Tre altezze: una riga, metà, quasi tutto. Ognuno ricorda la sua.
// La maniglia si trascina, si tocca o si usa con le frecce. «Indietro» prima abbassa, poi chiude. Mentre si regola un cursore resta solo quello, e la scena torna grande.
import { useEffect, useRef, type KeyboardEvent as Tasto, type PointerEvent as Punta, type ReactElement, type ReactNode } from 'react';
import type { AltezzaFoglio } from '../dati/tipi-dati.ts';
import { t } from '../nucleo/lingue.ts';
import { ditaMie, FERMO, VELOCE, zittisciClic } from './gesti.ts';
import { vibra } from './tatto.ts';
import { cambiaPreferenze, usePreferenze } from './usa.ts';
import './foglio.css';

const ORDINE: readonly AltezzaFoglio[] = ['bassa', 'mezza', 'alta'], COME: Record<AltezzaFoglio, string> = { bassa: 'una riga', mezza: t('metà'), alta: 'quasi tutto' };
export function Foglio({ nome, titolo, etichetta, chiudi, children, azioni, sotto, corpo = 'scorre', className = '' }: { /** Sotto questo nome si ricorda l'altezza. */ nome: string; titolo: ReactNode; etichetta: string; chiudi: () => void; children: ReactNode; /** Accanto al titolo. */ azioni?: ReactNode; /** Sotto il contenuto, sempre in vista: il campo dove si scrive. */ sotto?: ReactNode; corpo?: string; className?: string }): ReactElement {
  const { fogli } = usePreferenze(), alta = fogli[nome] ?? 'mezza', r = useRef<HTMLElement>(null), imposta = (a: AltezzaFoglio): void => { if (a !== alta) { vibra('passo'); cambiaPreferenze({ fogli: { ...fogli, [nome]: a } }); } };
  // «Indietro»: da quasi tutto a metà, poi si chiude. Si ascolta prima degli altri, che chiuderebbero subito
  useEffect(() => { if (alta !== 'alta') return; const f = (e: Event): void => { if (document.querySelector('dialog[open], .menu')) return; e.preventDefault(); e.stopImmediatePropagation(); cambiaPreferenze({ fogli: { ...fogli, [nome]: 'mezza' } }); }; document.addEventListener('indietro', f, true); return () => document.removeEventListener('indietro', f, true); }, [alta, fogli, nome]);
  const trascina = (e: Punta<HTMLElement>): void => {
    if (e.button || !e.isPrimary || (e.target as HTMLElement).closest('.fatto, input, select')) return; const f = r.current!, y0 = e.clientY, h0 = f.offsetHeight, id = e.pointerId, el = e.currentTarget; let mosso = false, u = { y: y0, t: e.timeStamp }, v = 0;
    const muovi = (q: PointerEvent): void => { if (q.pointerId !== id) return; const d = y0 - q.clientY; if (!mosso && Math.abs(d) < FERMO) return; if (!mosso) { mosso = true; el.setPointerCapture(id); f.classList.add('si-muove'); } const dt = q.timeStamp - u.t; if (dt > 24) { v = (u.y - q.clientY) / dt; u = { y: q.clientY, t: q.timeStamp }; } f.style.height = `${Math.max(60, h0 + d)}px`; };
    const fine = (q: PointerEvent): void => {
      if (q.pointerId !== id) return; el.removeEventListener('pointermove', muovi); el.removeEventListener('pointerup', fine); el.removeEventListener('pointercancel', fine); if (!mosso) return;
      // Le altezze si leggono finché non c'è animazione: altrimenti il browser risponde con quella di adesso, e sembrano tutte uguali
      const h = f.offsetHeight; f.style.height = ''; const alte = ORDINE.map((a) => misura(f, a)); f.style.height = `${h}px`; void f.offsetHeight; f.classList.remove('si-muove'); f.style.height = ''; zittisciClic(q); if (q.type === 'pointercancel') return;
      // Un colpo veloce va all'altezza che viene dopo, da dove il dito si alza; se no vince la più vicina. Sotto una riga si chiude
      const vicina = alte.reduce((m, x, j) => (Math.abs(x - h) < Math.abs(alte[m]! - h) ? j : m), 0), n = v > VELOCE ? alte.filter((x) => x <= h).length : v < -VELOCE ? alte.filter((x) => x < h).length - 1 : vicina; if (n < 0 || h < alte[0]! * 0.62) { chiudi(); return; } imposta(ORDINE[Math.min(2, n)]!);
    };
    el.addEventListener('pointermove', muovi); el.addEventListener('pointerup', fine); el.addEventListener('pointercancel', fine);
  };
  const tasti = (e: Tasto): void => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); imposta(ORDINE[Math.max(0, Math.min(2, ORDINE.indexOf(alta) + d))]!); };
  // Finché un dito è su un cursore il resto del pannello sparisce: si vede la foto intera mentre cambia. Il pannello resta dov'è, così il dito non perde il cursore
  const regola = (e: Punta<HTMLElement>): void => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('input[type=range]')?.closest<HTMLElement>('.cursore'), f = r.current, dentro = f?.closest<HTMLElement>('.editor'); if (!c || !f || !dentro || e.pointerType === 'mouse' || !e.isPrimary) return; const x0 = e.clientX, id = e.pointerId; let via = false;
    const muovi = (q: PointerEvent): void => { if (q.pointerId !== id || via || Math.abs(q.clientX - x0) < 4) return; via = true; const s = f.getBoundingClientRect(), d = dentro.getBoundingClientRect(); dentro.style.setProperty('--foglio-giu', `${Math.max(0, d.bottom - s.bottom)}px`); dentro.style.setProperty('--foglio-alto', `${s.height}px`); c.classList.add('in-mano'); dentro.classList.add('regola'); };
    const fine = (q: PointerEvent): void => { if (q.pointerId !== id) return; removeEventListener('pointermove', muovi, true); removeEventListener('pointerup', fine, true); removeEventListener('pointercancel', fine, true); if (via) { c.classList.remove('in-mano'); dentro.classList.remove('regola'); } };
    addEventListener('pointermove', muovi, true); addEventListener('pointerup', fine, true); addEventListener('pointercancel', fine, true);
  };
  return (
    <aside ref={r} className={`foglio-basso ${className}`} data-alta={alta} aria-label={etichetta} onPointerDownCapture={regola}>
      <header ref={ditaMie} onPointerDown={trascina}>
        <button type="button" className="maniglia" aria-label={t('Altezza del pannello: {1}. Tocca per cambiarla', COME[alta])} title="Alza o abbassa il pannello" onKeyDown={tasti} onClick={() => imposta(alta === 'mezza' ? 'alta' : 'mezza')}><i /></button>
        <h2 className="taglia">{titolo}</h2>{azioni}
      </header>
      {/* la chiave: ogni contenuto si apre dall’inizio, non da dove si era arrivati in quello prima */}<div key={nome} className={corpo}>{children}</div>{sotto}
    </aside>
  );
}
/** Quanti pixel fa un'altezza qui e adesso: la dice il foglio di stile, che conosce barre e bordi dello schermo. */
function misura(f: HTMLElement, a: AltezzaFoglio): number { const prima = f.dataset.alta; f.dataset.alta = a; const h = parseFloat(getComputedStyle(f).height); f.dataset.alta = prima; return h; }
