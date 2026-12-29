// Il nome dei comandi con la sola icona: compare fermandosi sopra con il mouse, arrivandoci con la tastiera o tenendoli premuti con il dito, che alzandosi non li fa scattare. Prende il posto del «title» del browser, che arriva tardi e con la tastiera non si vede.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { limita } from '../nucleo/geometria.ts';
import { attesaLunga, FERMO } from './gesti.ts';
import { vibra } from './tatto.ts';
import { preferenze } from './usa.ts';

/** Dove tenere premuto fa già qualcos'altro: lì il nome non compare. */
const OCCUPATI = '[data-guida="annulla"], [data-lungo], [data-scelta], [data-pezzo], [data-pagina], [data-prova], .presa, .apri-ai';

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
    // Con le dita: si tiene premuto, si legge, si alza. Il clic che arriverebbe non conta
    let tiene: ReturnType<typeof setTimeout> | undefined, x0 = 0, y0 = 0, letto = false; const lascia = (): void => { clearTimeout(tiene); tiene = undefined; };
    const preme = (e: PointerEvent): void => {
      lascia(); letto = false; if (e.pointerType === 'mouse' || !e.isPrimary || !preferenze().gesti.lungo) return; const b = (e.target as HTMLElement).closest?.<HTMLElement>('button, a, [role="button"]'); if (!b || b.closest(OCCUPATI)) return; const icona = !b.textContent?.trim() || b.matches('.pi, .sceglie'), nome = b.title || b.dataset.suggerisci || b.getAttribute('aria-label'); if (!icona || !nome) return;
      x0 = e.clientX; y0 = e.clientY; tiene = setTimeout(() => { tiene = undefined; letto = true; vibra('lungo'); if (!b.title && !b.dataset.suggerisci) b.dataset.suggerisci = nome; mostra(b, 0); }, attesaLunga());
    }, muove = (e: PointerEvent): void => { if (tiene && Math.hypot(e.clientX - x0, e.clientY - y0) > FERMO) lascia(); }, alza = (): void => { lascia(); if (letto) setTimeout(() => { letto = false; via(); }, 900); }, clic = (e: MouseEvent): void => { if (letto) { e.preventDefault(); e.stopPropagation(); } }, menu = (e: Event): void => { if (letto || tiene) e.preventDefault(); };
    document.addEventListener('pointerdown', preme); document.addEventListener('pointermove', muove, { passive: true }); document.addEventListener('pointerup', alza); document.addEventListener('pointercancel', alza); document.addEventListener('click', clic, true); document.addEventListener('contextmenu', menu);
    document.addEventListener('pointerover', sopra); document.addEventListener('pointerdown', via, true); document.addEventListener('keydown', via, true); document.addEventListener('focusin', fuoco); document.addEventListener('scroll', via, true); document.documentElement.addEventListener('pointerleave', via); addEventListener('hashchange', via);
    return () => { removeEventListener('hashchange', via); via(); lascia(); document.removeEventListener('pointerdown', preme); document.removeEventListener('pointermove', muove); document.removeEventListener('pointerup', alza); document.removeEventListener('pointercancel', alza); document.removeEventListener('click', clic, true); document.removeEventListener('contextmenu', menu); document.removeEventListener('pointerover', sopra); document.removeEventListener('pointerdown', via, true); document.removeEventListener('keydown', via, true); document.removeEventListener('focusin', fuoco); document.removeEventListener('scroll', via, true); document.documentElement.removeEventListener('pointerleave', via); };
  }, []);
  // Sotto il comando, o sopra se sotto non c'è posto; di fianco alle colonne laterali. Una finestra aperta sta davanti a tutto: il «popover» ci sta sopra
  useEffect(() => { const e = r.current; if (!e || !v) return; try { e.showPopover(); } catch { /* browser senza popover: resta un riquadro normale */ } const w = e.offsetWidth, h = e.offsetHeight, x = v.lato ? Math.min(v.r.right + 8, innerWidth - w - 6) : limita(v.r.left + v.r.width / 2 - w / 2, 6, innerWidth - w - 6), y = v.lato ? v.r.top + v.r.height / 2 - h / 2 : v.r.bottom + 7 + h > innerHeight - 4 ? v.r.top - h - 7 : v.r.bottom + 7; e.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; e.style.opacity = '1'; }, [v]);
  return v ? <div key={v.testo + v.r.x} ref={r} className="suggerisci" popover="manual" aria-hidden="true">{v.testo}</div> : null;
}
