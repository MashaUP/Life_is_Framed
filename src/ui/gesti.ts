// Le dita, in un posto solo: quanto dura una pressione, quanto bisogna trascinare, che cosa interrompe un gesto. Tutta l'app prende da qui.
// Due regole (docs/DESIGN.md): ogni gesto ha un pulsante che fa la stessa cosa, e nessun gesto fa qualcosa che non si può annullare.
import { useEffect, useMemo, useRef, type MouseEvent as ClicReact, type PointerEvent as PuntatoreReact, type RefObject } from 'react';
import { preferenze, useStabile } from './usa.ts';
import { vibra } from './tatto.ts';

/** Pixel dello schermo e millisecondi. */
export const FERMO = 10, VIA = 60, VELOCE = 0.55, BORDO = 24, COLPETTO = 250, DOPPIO = 320, ANCORA = 400;
export const attesaLunga = (): number => preferenze().gesti.attesa;
/** Vicino al bordo comanda il sistema: su Android lo stesso gesto torna indietro. */
export const sulBordo = (x: number): boolean => x < BORDO || x > innerWidth - BORDO;
/** Quando si trascina con la tastiera aperta o sopra un campo, il gesto è della scrittura. */
const scrive = (e: EventTarget | null): boolean => !!(e as HTMLElement | null)?.closest?.('input:not([type=range]):not([type=checkbox]), textarea, select, [contenteditable]');

/** Alzando il dito il browser può mandare ancora un clic, lì dove ci si è fermati: dopo un gesto non conta. Se arriva più tardi, o da un'altra parte, è un tocco vero e deve valere. */
export function zittisciClic(da: { clientX: number; clientY: number }): void { const f = (q: MouseEvent): void => { if (Math.hypot(q.clientX - da.clientX, q.clientY - da.clientY) > 30) return; q.preventDefault(); q.stopPropagation(); }; addEventListener('click', f, { capture: true, once: true }); setTimeout(() => removeEventListener('click', f, true), 60); }

/**
 * Dopo un colpo veloce su un pezzo che si trascina da sé (touch-action «none» o «pan-y»), Chromium crede che la pagina stia ancora scorrendo, e per quasi un secondo butta via il primo tocco, ovunque cada:
 * si lancia via un avviso, si tocca subito un pulsante, e non succede niente. Se il movimento del dito è già stato preso da noi, non lo crede più.
 * Si ascolta solo finché il dito è su uno di quei pezzi: altrove lo scorrimento non deve aspettare nessuno. Dove non c'è niente da scorrere, meglio dichiararlo prima: «ditaMie».
 */
export function ditaLibere(): void {
  const scorre = (s: CSSStyleDeclaration): boolean => /auto|scroll/.test(`${s.overflowX} ${s.overflowY}`);
  document.addEventListener('pointerdown', (e) => {
    const el = e.target as HTMLElement; if (e.pointerType !== 'touch' || !(el instanceof Element) || el.closest('input, textarea, select')) return;
    let come = ''; for (let x: Element | null = el; x && !come; x = x.parentElement) { const s = getComputedStyle(x); if (s.touchAction === 'none' || s.touchAction === 'pan-y') come = s.touchAction; else if (scorre(s)) break; } if (!come) return;
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY; let nostro = come === 'none';
    const ferma = (q: TouchEvent): void => { const d = q.touches[0]; if (!nostro && (!d || Math.abs(d.clientX - x0) <= Math.abs(d.clientY - y0))) return; nostro = true; if (q.cancelable) q.preventDefault(); };
    const via = (q: PointerEvent): void => { if (q.pointerId !== id) return; (el as HTMLElement).removeEventListener('touchmove', ferma); removeEventListener('pointerup', via, true); removeEventListener('pointercancel', via, true); };
    (el as HTMLElement).addEventListener('touchmove', ferma, { passive: false }); addEventListener('pointerup', via, true); addEventListener('pointercancel', via, true);
  }, true);
}

/** Lo stesso, detto prima che il dito arrivi: anche con il telefono affaticato funziona sempre. Si mette come «ref» su avvisi, maniglie e pulsanti che si trascinano. */
export function ditaMie(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined; const no = (q: TouchEvent): void => { if (q.cancelable && !(q.target as Element).closest('input, textarea, select, .sopra-palco')) q.preventDefault(); };
  el.addEventListener('touchmove', no, { passive: false }); return () => el.removeEventListener('touchmove', no);
}

export interface Premuto { x: number; y: number; /** L'elemento premuto, quello che risponde al selettore. */ el: HTMLElement; dita: boolean }
export interface Pressione { onPointerDown: (e: PuntatoreReact) => void; onPointerMove: (e: PuntatoreReact) => void; onPointerUp: () => void; onPointerCancel: () => void; onClickCapture: (e: ClicReact) => void; onContextMenu: (e: ClicReact) => void }
/**
 * Tenere premuto. Si mette sul contenitore: «selettore» dice quali elementi dentro rispondono. Con il mouse vale il tasto destro, con la tastiera il tasto Menu.
 * Dopo una pressione lunga il clic che arriva alzando il dito non conta. «fine» scatta quando il dito si alza.
 */
export function usePressione(selettore: string, fai: ((p: Premuto) => void) | null, fine?: () => void, /** Falso dove il tasto destro serve al browser, per esempio sui collegamenti. */ mouse = true): Pressione {
  const s = useRef<{ timer: ReturnType<typeof setTimeout> | undefined; x: number; y: number; fatto: boolean }>({ timer: undefined, x: 0, y: 0, fatto: false }), va = useStabile((p: Premuto) => fai?.(p)), basta = useStabile(() => fine?.()), accesa = !!fai;
  useEffect(() => () => clearTimeout(s.current.timer), []);
  return useMemo((): Pressione => {
    const chi = (e: EventTarget | null): HTMLElement | null => (e as HTMLElement | null)?.closest?.<HTMLElement>(selettore) ?? null, ferma = (): void => { clearTimeout(s.current.timer); s.current.timer = undefined; }, su = (): void => { ferma(); if (s.current.fatto) { basta(); setTimeout(() => { s.current.fatto = false; }, 60); } };
    return {
      onPointerDown: (e) => {
        ferma(); s.current.fatto = false; const el = chi(e.target); if (!accesa || !el || e.pointerType === 'mouse' || !e.isPrimary || !preferenze().gesti.lungo || scrive(e.target)) return;
        const { clientX: x, clientY: y } = e; s.current.x = x; s.current.y = y; s.current.timer = setTimeout(() => { s.current.timer = undefined; if (!el.isConnected) return; s.current.fatto = true; vibra('lungo'); va({ x, y, el, dita: true }); }, attesaLunga());
      },
      onPointerMove: (e) => { if (s.current.timer && Math.hypot(e.clientX - s.current.x, e.clientY - s.current.y) > FERMO) ferma(); },
      onPointerUp: su, onPointerCancel: su,
      onClickCapture: (e) => { if (s.current.fatto) { s.current.fatto = false; e.preventDefault(); e.stopPropagation(); } },
      onContextMenu: (e) => { const el = chi(e.target); if (!accesa || !el || scrive(e.target)) return; const dito = (e.nativeEvent as PointerEvent).pointerType === 'touch' || !!s.current.timer || s.current.fatto; if (!dito && !mouse) return; e.preventDefault(); if (dito) return; const r = el.getBoundingClientRect(); va({ x: e.clientX || r.left + r.width / 2, y: e.clientY || r.top + r.height / 2, el, dita: false }); },
    };
  }, [selettore, accesa, va, basta, mouse]);
}

/** Buttare via con il dito: di lato o in giù, di 60 pixel o con un colpo veloce. «tocca» dice se il dito è appoggiato: chi ha un conto alla rovescia lo ferma. */
export function useVia(via: () => void, tocca?: (si: boolean) => void, /** Falso se sotto il dito la pagina deve poter scorrere: allora si butta via solo di lato. */ giu = true): { ref?: typeof ditaMie; onPointerDown: (e: PuntatoreReact<HTMLElement>) => void } {
  const va = useStabile(via), sente = useStabile((si: boolean) => tocca?.(si));
  return useMemo(() => ({
    ...(giu ? { ref: ditaMie } : {}),
    onPointerDown: (e) => {
      if (e.button || !e.isPrimary) return; const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, id = e.pointerId; let dx = 0, dy = 0, mosso = false, prima = { x: x0, y: y0, t: e.timeStamp }, v = 0; sente(true);
      const muovi = (q: PointerEvent): void => {
        if (q.pointerId !== id) return; dx = q.clientX - x0; dy = giu ? Math.max(0, q.clientY - y0) : 0; if (!mosso && Math.hypot(dx, dy) < FERMO) return;
        if (!mosso) { mosso = true; el.setPointerCapture?.(id); el.style.transition = 'none'; }
        const t = q.timeStamp - prima.t; if (t > 24) { v = Math.hypot(q.clientX - prima.x, q.clientY - prima.y) / t; prima = { x: q.clientX, y: q.clientY, t: q.timeStamp }; }
        const o = Math.abs(dx) >= dy; el.style.transform = o ? `translateX(${dx}px)` : `translateY(${dy}px)`; el.style.opacity = String(Math.max(0.25, 1 - (o ? Math.abs(dx) : dy) / 260));
      }, fine = (q: PointerEvent): void => {
        if (q.pointerId !== id) return; removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('pointercancel', fine); sente(false); if (!mosso) return;
        const o = Math.abs(dx) >= dy, quanto = o ? Math.abs(dx) : dy, si = q.type === 'pointerup' && (quanto > VIA || (v > VELOCE && quanto > 22));
        zittisciClic(q);
        el.style.transition = 'transform 0.16s ease-out, opacity 0.16s ease-out';
        if (si) { el.style.transform = o ? `translateX(${Math.sign(dx) * (innerWidth * 0.6)}px)` : 'translateY(160px)'; el.style.opacity = '0'; setTimeout(va, 150); } else { el.style.transform = ''; el.style.opacity = ''; }
      };
      addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('pointercancel', fine);
    },
  }), [va, sente, giu]);
}

/** Portare qualcosa da un'altra parte: con le dita si tiene premuto finché si solleva, con il mouse si trascina e basta. Finché non si solleva, scorrere l'elenco funziona come sempre. */
export interface Trasporto {
  /** Dice se quell'elemento si può sollevare. */ prendi: (el: HTMLElement, x: number, y: number) => boolean;
  porta: (x: number, y: number) => void;
  lascia: (x: number, y: number) => void;
  annulla: () => void;
}
export function useTrasporto(r: RefObject<HTMLElement | null>, selettore: string, o: Trasporto, acceso = true): void {
  const prendi = useStabile(o.prendi), porta = useStabile(o.porta), lascia = useStabile(o.lascia), annulla = useStabile(o.annulla);
  useEffect(() => {
    const e = r.current; if (!e || !acceso) return; let timer: ReturnType<typeof setTimeout> | undefined, su = false, id = -1, x0 = 0, y0 = 0, el: HTMLElement | null = null, zitto = false;
    const solleva = (x: number, y: number, dita: boolean): void => { if (!el?.isConnected || !prendi(el, x, y)) { pulisci(); return; } su = true; zitto = true; if (dita) vibra('lungo'); try { e.setPointerCapture(id); } catch { /* il dito si è già alzato */ } porta(x, y); },
      pulisci = (): void => { clearTimeout(timer); timer = undefined; su = false; id = -1; el = null; removeEventListener('keydown', tasto, true); },
      giu = (q: PointerEvent): void => { if (id !== -1 || q.button || !q.isPrimary || scrive(q.target)) return; const c = (q.target as HTMLElement).closest<HTMLElement>(selettore); if (!c || !e.contains(c)) return; el = c; id = q.pointerId; x0 = q.clientX; y0 = q.clientY; zitto = false; addEventListener('keydown', tasto, true); if (q.pointerType !== 'mouse') { if (!preferenze().gesti.lungo) { pulisci(); return; } timer = setTimeout(() => solleva(x0, y0, true), attesaLunga()); } },
      muovi = (q: PointerEvent): void => { if (q.pointerId !== id) return; if (su) { porta(q.clientX, q.clientY); return; } if (Math.hypot(q.clientX - x0, q.clientY - y0) < (q.pointerType === 'mouse' ? 6 : FERMO)) return; if (q.pointerType === 'mouse') solleva(q.clientX, q.clientY, false); else pulisci(); },
      fine = (q: PointerEvent): void => { if (q.pointerId !== id) return; const era = su; pulisci(); if (era) { if (q.type === 'pointerup') lascia(q.clientX, q.clientY); else annulla(); setTimeout(() => { zitto = false; }, 60); } },
      // Lo scorrimento si ferma solo quando qualcosa è in mano: prima il dito serve a scorrere
      tocco = (q: TouchEvent): void => { if (su && q.cancelable) q.preventDefault(); }, clic = (q: Event): void => { if (zitto) { zitto = false; q.preventDefault(); q.stopPropagation(); } }, menu = (q: Event): void => { if (su || timer) q.preventDefault(); },
      tasto = (q: KeyboardEvent): void => { if (q.key === 'Escape' && su) { q.preventDefault(); q.stopPropagation(); pulisci(); annulla(); } };
    e.addEventListener('pointerdown', giu); e.addEventListener('pointermove', muovi); e.addEventListener('pointerup', fine); e.addEventListener('pointercancel', fine); e.addEventListener('touchmove', tocco, { passive: false }); e.addEventListener('click', clic, true); e.addEventListener('contextmenu', menu, true);
    return () => { const era = su; pulisci(); if (era) annulla(); e.removeEventListener('pointerdown', giu); e.removeEventListener('pointermove', muovi); e.removeEventListener('pointerup', fine); e.removeEventListener('pointercancel', fine); e.removeEventListener('touchmove', tocco); e.removeEventListener('click', clic, true); e.removeEventListener('contextmenu', menu, true); };
  }, [r, selettore, acceso, prendi, porta, lascia, annulla]);
}
/** La figura che segue il dito mentre si porta qualcosa: una copia di ciò che si vede nel pulsante. */
export function fantasma(el: HTMLElement): { a: (x: number, y: number) => void; via: () => void } {
  const r = el.getBoundingClientRect(), f = document.createElement('div'), img = el.querySelector('img'); f.className = 'fantasma'; f.setAttribute('aria-hidden', 'true'); const k = Math.min(1, 150 / Math.max(r.width, r.height)); f.style.width = `${r.width * k}px`; f.style.height = `${r.height * k}px`;
  if (img) { const c = img.cloneNode() as HTMLImageElement; c.loading = 'eager'; f.append(c); } else f.textContent = el.textContent; document.body.append(f);
  return { a: (x, y) => { f.style.transform = `translate(${x}px, ${y}px) translate(-50%, -72%)`; }, via: () => f.remove() };
}
/** Vero la prima volta che un ingrandimento con due dita passa una soglia: +1 si allarga, -1 si stringe. Il resto del gesto non conta. */
export function usePizzico(/** L'elemento, non un riferimento: gli elenchi compaiono quando i dati sono letti, e chi ascolta deve accorgersene. */ e: HTMLElement | null, fai: ((verso: 1 | -1) => void) | null): void {
  const va = useStabile((v: 1 | -1) => fai?.(v)), acceso = !!fai;
  useEffect(() => {
    if (!e || !acceso) return; let da = 0; const quanto = (t: TouchList): number => Math.hypot(t[0]!.clientX - t[1]!.clientX, t[0]!.clientY - t[1]!.clientY),
      // Chi ha ingrandito la pagina per leggere meglio sta usando le due dita per quello: non si toccano
      giu = (q: TouchEvent): void => { da = q.touches.length === 2 && (visualViewport?.scale ?? 1) < 1.05 && preferenze().gesti.dita ? quanto(q.touches) : 0; },
      muovi = (q: TouchEvent): void => { if (!da || q.touches.length !== 2) return; if (q.cancelable) q.preventDefault(); const k = quanto(q.touches) / da; if (k > 1.28 || k < 0.78) { da = quanto(q.touches); vibra('aggancio'); va(k > 1 ? 1 : -1); } };
    e.addEventListener('touchstart', giu, { passive: true }); e.addEventListener('touchmove', muovi, { passive: false }); return () => { e.removeEventListener('touchstart', giu); e.removeEventListener('touchmove', muovi); };
  }, [e, acceso, va]);
}
