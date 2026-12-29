// La scena con un po' di profondità: inclinando il telefono, o muovendo il mouse, il soggetto si stacca appena dallo sfondo. Spenta di partenza (Impostazioni › Movimento) e ferma con il movimento ridotto.
import { useEffect, useRef, type RefObject } from 'react';
import { perEditor, quandoPronta } from '../../dati/risorse.ts';
import { matriceDi } from '../../disegno/contorno.ts';
import { disegnaRitaglio, sagoma } from '../../disegno/foto.ts';
import { disegnaPagina } from '../../disegno/pagina.ts';
import { dividi, FONDO, MARGINE, SOGGETTO, type Piani } from '../../disegno/profondita.ts';
import { creaTela } from '../../disegno/tela.ts';
import type { ElFoto, ElSoggetto, Pagina, Punto } from '../../nucleo/tipi.ts';
import { conMovimento, usePreferenze } from '../usa.ts';

const LATO = 1500;
/** Null se la scena non ha un soggetto scontornato sulla foto principale, o se qualcosa non è ancora pronto. */
export function piani(p: Pagina): Piani | null {
  const f = p.elementi.find((e): e is ElFoto => e.tipo === 'foto' && !!e.principale && e.visibile), s = f ? p.elementi.filter((e): e is ElSoggetto => e.tipo === 'soggetto' && e.foto === f.id && !!e.maschera) : []; if (!f || !s.length || !perEditor.immagine(f.risorsa)) return null;
  const k = Math.min(1, LATO / Math.max(p.w, p.h)), { tela: intera, g } = creaTela(p.w * k, p.h * k), { tela: forme, g: h } = creaTela(p.w * k, p.h * k); let attende = false;
  disegnaPagina(g, p, { k, risorse: perEditor, finale: true, attende: () => { attende = true; }, solo: (e) => e.id === f.id }); if (attende) return null;
  h.setTransform(k, 0, 0, k, 0, 0); h.transform(...matriceDi(f)); for (const x of s) { const m = perEditor.maschera(x.maschera); if (!m) return null; disegnaRitaglio(h, sagoma(x.maschera!, m), f); }
  const r = dividi(intera, forme); intera.width = 0; forme.width = 0; return r;
}

export interface Profondita { piani: RefObject<Piani | null>; /** Da -1 a 1 sui due assi, già ammorbidito. */ dove: RefObject<Punto>; /** Da chiamare a ogni fotogramma. */ passo: () => void }
export function useProfondita(p: Pagina, tela: RefObject<HTMLCanvasElement | null>): Profondita {
  const { profondita } = usePreferenze(), accesa = profondita && conMovimento(), r = useRef<Piani | null>(null), dove = useRef<Punto>({ x: 0, y: 0 }), meta = useRef<Punto>({ x: 0, y: 0 });
  useEffect(() => {
    r.current = null; if (!accesa) return; let id = 0; const prova = (): void => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { if (!r.current) r.current = piani(p); }); }; prova(); const via = quandoPronta(prova);
    return () => { cancelAnimationFrame(id); via(); for (const t of Object.values(r.current ?? {}) as HTMLCanvasElement[]) t.width = 0; r.current = null; };
  }, [p, accesa]);
  useEffect(() => {
    if (!accesa) return; let zero: { b: number; g: number } | null = null; const lim = (v: number): number => Math.max(-1, Math.min(1, v));
    // Il punto di partenza è come si tiene il telefono in quel momento, e segue piano chi cambia posizione
    const inclina = (e: DeviceOrientationEvent): void => { if (e.beta === null || e.gamma === null) return; zero ??= { b: e.beta, g: e.gamma }; zero.b += (e.beta - zero.b) * 0.01; zero.g += (e.gamma - zero.g) * 0.01; const dritto = innerHeight > innerWidth, x = dritto ? e.gamma - zero.g : e.beta - zero.b, y = dritto ? e.beta - zero.b : -(e.gamma - zero.g); meta.current = { x: lim(x / 18), y: lim(y / 18) }; };
    const topo = (e: PointerEvent): void => { if (e.pointerType !== 'mouse' || !tela.current) return; meta.current = { x: lim((e.clientX / innerWidth) * 2 - 1), y: lim((e.clientY / innerHeight) * 2 - 1) }; };
    addEventListener('deviceorientation', inclina); addEventListener('pointermove', topo); return () => { removeEventListener('deviceorientation', inclina); removeEventListener('pointermove', topo); meta.current = { x: 0, y: 0 }; };
  }, [accesa, tela]);
  return { piani: r, dove, passo: () => { const d = dove.current, m = meta.current; dove.current = { x: d.x + (m.x - d.x) * 0.14, y: d.y + (m.y - d.y) * 0.14 }; } };
}
/** Su iPhone l'inclinazione si legge solo dopo un permesso, chiesto con un tocco. */
export async function permessoInclinazione(): Promise<void> { const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent; if (D?.requestPermission) await D.requestPermission().catch(() => 'denied'); }

/** Disegna i due piani nella posizione di adesso, e chiama «sopra» con lo spostamento del soggetto: contorni, nomi e azioni lo seguono. */
export function disegnaPiani(g: CanvasRenderingContext2D, x: Piani, d: Punto, w: number, h: number, sopra: (dx: number, dy: number) => void): void {
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); const W = w * MARGINE, H = h * MARGINE; g.drawImage(x.fondo, (w - W) / 2 - d.x * FONDO * w, (h - H) / 2 - d.y * FONDO * w, W, H);
  const dx = d.x * SOGGETTO * w, dy = d.y * SOGGETTO * w * 0.6; g.drawImage(x.soggetto, dx, dy, w, h); g.restore(); sopra(dx, dy);
}
