// Come scorre una pagina: tornando indietro si ritrova il punto da cui si era partiti, scendendo la barra in basso si toglie di mezzo, salendo ritorna.
import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { scorsa, segnaScorsa } from './percorso.ts';
import { conMovimento } from './usa.ts';

/** In cima, con calma se le animazioni sono accese. */
export const inCima = (): void => document.getElementById('contenuto')?.scrollTo({ top: 0, behavior: conMovimento() ? 'smooth' : 'auto' });
/** Oltre questi pixel il titolo della pagina è uscito: lo riprende la riga in alto. */
const TITOLO = 72, PRIMA = 140;

/** «dove» è l'indirizzo della pagina: quando cambia si decide da che altezza partire. Restituisce se il titolo è già scorso via. */
export function useScorrimento(guscio: RefObject<HTMLElement | null>, dove: string, acceso: boolean): boolean {
  const [giu, setGiu] = useState(false);
  useLayoutEffect(() => {
    const m = document.getElementById('contenuto'), g = guscio.current; if (!m || !acceso) { setGiu(false); if (g) delete g.dataset.barra; return; }
    const meta = scorsa(); let ritrova = meta > 0, prima = 0, verso = 0, tastiera = false; delete g!.dataset.barra;
    const segna = (y: number): void => setGiu(y > TITOLO), barra = (via: boolean): void => { if (via) g!.dataset.barra = 'via'; else delete g!.dataset.barra; };
    // Il contenuto arriva un po' alla volta: si riprova finché la pagina è abbastanza lunga, o finché chi legge non scorre da sé
    const prova = (): void => { if (!ritrova) return; m.scrollTop = meta; if (Math.abs(m.scrollTop - meta) < 2) smetti(); }, smetti = (): void => { ritrova = false; prima = m.scrollTop; o.disconnect(); clearTimeout(limite); }, o = new ResizeObserver(prova), limite = setTimeout(() => { if (ritrova) smetti(); }, 4000), mani = (): void => { if (ritrova) smetti(); };
    if (ritrova) { for (const e of m.children) o.observe(e); prova(); } else m.scrollTop = 0;
    const scorri = (): void => {
      const y = m.scrollTop; segna(y); if (ritrova) return; segnaScorsa(y); const d = y - prima; prima = y; verso = Math.sign(d) === Math.sign(verso) ? verso + d : d;
      if (verso < -8 || y < PRIMA || y + m.clientHeight > m.scrollHeight - 4) barra(false); else if (verso > 14 && conMovimento() && !tastiera) barra(true);
    }, tasto = (e: KeyboardEvent): void => { if (e.key === 'Tab') { tastiera = true; barra(false); } }, dito = (): void => { tastiera = false; mani(); };
    segna(m.scrollTop); m.addEventListener('scroll', scorri, { passive: true }); document.addEventListener('keydown', tasto); m.addEventListener('pointerdown', dito, true); m.addEventListener('wheel', mani, { passive: true });
    return () => { o.disconnect(); clearTimeout(limite); m.removeEventListener('scroll', scorri); document.removeEventListener('keydown', tasto); m.removeEventListener('pointerdown', dito, true); m.removeEventListener('wheel', mani); };
  }, [guscio, dove, acceso]);
  useEffect(() => { const g = guscio.current; if (g) g.dataset.scorsa = giu ? 'giu' : 'cima'; }, [guscio, giu]);
  return giu;
}
