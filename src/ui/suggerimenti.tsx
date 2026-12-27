// Il nome dei comandi con la sola icona: compare fermandosi sopra con il mouse o arrivandoci con la tastiera. Prende il posto del «title» del browser, che arriva tardi e con la tastiera non si vede.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { limita } from '../nucleo/geometria.ts';

export function Suggerimenti(): ReactElement | null {
  const [v, set] = useState<{ testo: string; r: DOMRect; lato: boolean } | null>(null), r = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let di: HTMLElement | null = null, attesa: ReturnType<typeof setTimeout> | undefined;
    const via = (): void => { clearTimeout(attesa); if (di?.dataset.suggerisci && !di.title) di.title = di.dataset.suggerisci; di = null; set(null); };
    const mostra = (e: HTMLElement, dopo: number): void => {
      const testo = e.title || e.dataset.suggerisci; if (di === e || !testo) return; via(); di = e;
      e.dataset.suggerisci = testo; if (!e.getAttribute('aria-label') && !e.textContent?.trim()) e.setAttribute('aria-label', testo); e.removeAttribute('title'); // se no si vedrebbero tutti e due
      attesa = setTimeout(() => { if (di !== e || !e.isConnected) return; const c = e.closest('.nav, .cassettiera'); set({ testo, r: e.getBoundingClientRect(), lato: !!c && c.clientHeight > c.clientWidth }); }, dopo); // sul telefono la colonna è una fila in basso
    };
    const sopra = (e: PointerEvent): void => { if (e.pointerType !== 'mouse') return; const t = (e.target as HTMLElement).closest?.<HTMLElement>('[title], [data-suggerisci]') ?? null; if (t) mostra(t, 380); else if (di) via(); };
    const fuoco = (e: FocusEvent): void => { const t = e.target as HTMLElement; if (t.matches?.('[title], [data-suggerisci]') && t.matches(':focus-visible')) mostra(t, 80); else if (di) via(); };
    document.addEventListener('pointerover', sopra); document.addEventListener('pointerdown', via, true); document.addEventListener('keydown', via, true); document.addEventListener('focusin', fuoco); document.addEventListener('scroll', via, true); document.documentElement.addEventListener('pointerleave', via);
    return () => { via(); document.removeEventListener('pointerover', sopra); document.removeEventListener('pointerdown', via, true); document.removeEventListener('keydown', via, true); document.removeEventListener('focusin', fuoco); document.removeEventListener('scroll', via, true); document.documentElement.removeEventListener('pointerleave', via); };
  }, []);
  // Sotto il comando, o sopra se sotto non c'è posto; di fianco alle colonne laterali. Una finestra aperta sta davanti a tutto: il «popover» ci sta sopra
  useEffect(() => { const e = r.current; if (!e || !v) return; try { e.showPopover(); } catch { /* browser senza popover: resta un riquadro normale */ } const w = e.offsetWidth, h = e.offsetHeight, x = v.lato ? Math.min(v.r.right + 8, innerWidth - w - 6) : limita(v.r.left + v.r.width / 2 - w / 2, 6, innerWidth - w - 6), y = v.lato ? v.r.top + v.r.height / 2 - h / 2 : v.r.bottom + 7 + h > innerHeight - 4 ? v.r.top - h - 7 : v.r.bottom + 7; e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; e.style.opacity = '1'; }, [v]);
  return v ? <div key={v.testo + v.r.x} ref={r} className="suggerisci" popover="manual" aria-hidden="true">{v.testo}</div> : null;
}
