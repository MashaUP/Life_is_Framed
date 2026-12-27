// Ascoltare un suono fuori dal montaggio: un lettore solo per volta, l'onda che fa da barra, il livello del microfono.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Pause, Play } from 'lucide-react';
import { ascolta } from '../dati/db.ts';
import { elencoSuoni, usiFoto, type Uso, type VoceSuono } from '../dati/foto.ts';
import { quandoCambiano } from '../dati/progetti.ts';
import { onda, suono, type Registrazione } from '../dati/suoni.ts';
import { linguaApp } from '../nucleo/lingue.ts';
import type { Id } from '../nucleo/tipi.ts';
import { segnalaErrore } from './avvisi.tsx';
import { useVicino } from './editor/anteprime.tsx';
import { useStabile } from './usa.ts';

export const orologio = (t: number, decimi = true): string => { const d = Math.max(0, Math.round(t * 10)), s = decimi ? Math.floor(d / 10) : Math.round(t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${decimi ? `${linguaApp() === 'en' ? '.' : ','}${d % 10}` : ''}`; };

/** I suoni dell'archivio e chi li usa, riletti quando qualcosa cambia. */
export function useSuoni(): { l: VoceSuono[]; usi: ReadonlyMap<Id, readonly Uso[]> } | undefined {
  const [v, set] = useState<{ l: VoceSuono[]; usi: Map<Id, Uso[]> }>();
  useEffect(() => { let vivo = true, attesa: ReturnType<typeof setTimeout> | undefined; const f = (): void => { clearTimeout(attesa); attesa = setTimeout(() => { void Promise.all([elencoSuoni(), usiFoto()]).then(([l, usi]) => { if (vivo) set({ l, usi }); }).catch((e: unknown) => segnalaErrore(e)); }, 40); }; f(); const via = ascolta(f), via2 = quandoCambiano(f); return () => { vivo = false; clearTimeout(attesa); via(); via2(); }; }, []);
  return v;
}

export interface Lettore { /** Il suono scelto, anche in pausa. */ id: Id | null; suona: boolean; /** A che punto è, in secondi. */ t: () => number; vai: (id: Id, da?: number) => void; ferma: () => void }
export function useLettore(): Lettore {
  const [s, set] = useState<{ id: Id | null; suona: boolean }>({ id: null, suona: false }), m = useRef<{ ctx: AudioContext | null; fonte: AudioBufferSourceNode | null; da: number; quando: number; lungo: number }>({ ctx: null, fonte: null, da: 0, quando: 0, lungo: 0 });
  const zitto = (): void => { const f = m.current.fonte; m.current.fonte = null; if (f) { f.onended = null; try { f.stop(); } catch { /* era già finito */ } f.disconnect(); } };
  const t = useStabile((): number => { const x = m.current; return x.fonte && x.ctx ? Math.min(x.lungo, x.da + x.ctx.currentTime - x.quando) : x.da; });
  const ferma = useStabile((): void => { const ora = t(); zitto(); m.current.da = ora; set((v) => ({ ...v, suona: false })); });
  const vai = useStabile((id: Id, da?: number): void => {
    const x = m.current, inizio = da ?? (id === s.id && x.da < x.lungo - 0.05 ? x.da : 0); zitto(); set({ id, suona: true }); x.da = inizio;
    const ctx = (x.ctx ??= new AudioContext()); void ctx.resume();
    suono(id).then((b) => { if (m.current.ctx !== ctx || ctx.state === 'closed') return; zitto(); const f = ctx.createBufferSource(); f.buffer = b; f.connect(ctx.destination); f.onended = () => { x.fonte = null; x.da = 0; set({ id, suona: false }); }; x.lungo = b.duration; x.quando = ctx.currentTime; x.fonte = f; f.start(0, Math.min(inizio, Math.max(0, b.duration - 0.02))); }, (e: unknown) => { set({ id: null, suona: false }); segnalaErrore(e); });
  });
  useEffect(() => { const x = m.current, via = (): void => { if (document.hidden) ferma(); }; document.addEventListener('visibilitychange', via); return () => { document.removeEventListener('visibilitychange', via); zitto(); void x.ctx?.close().catch(() => {}); x.ctx = null; }; }, [ferma]);
  return useMemo(() => ({ ...s, t, vai, ferma }), [s, t, vai, ferma]);
}

export function Ascolta({ x, l, piccolo }: { x: Pick<VoceSuono, 'id' | 'nome'>; l: Lettore; piccolo?: boolean }): ReactElement { const su = l.suona && l.id === x.id; return <button type="button" className={`pi pieno${piccolo ? ' mini' : ''}`} aria-label={su ? `Ferma «${x.nome}»` : `Ascolta «${x.nome}»`} onClick={() => (su ? l.ferma() : l.vai(x.id))}>{su ? <Pause size={piccolo ? 15 : 18} /> : <Play size={piccolo ? 15 : 18} />}</button>; }

/** L'onda del suono. La parte già ascoltata è più chiara; toccandola si riparte da lì. */
export function OndaSuono({ x, l }: { x: Pick<VoceSuono, 'id' | 'secondi'>; l: Lettore }): ReactElement {
  const [r, vicino] = useVicino<HTMLSpanElement>(), tela = useRef<HTMLCanvasElement>(null), punti = useRef<Float32Array | null>(null), mio = l.id === x.id, { t, suona } = l;
  const disegna = useStabile((): void => {
    const c = tela.current, p = punti.current; if (!c || !p || !c.clientWidth) return; const q = Math.min(2, devicePixelRatio || 1), W = Math.round(c.clientWidth * q), H = Math.round(c.clientHeight * q), g = c.getContext('2d')!, fatto = mio && x.secondi ? (t() / x.secondi) * W : 0, st = getComputedStyle(c); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.clearRect(0, 0, W, H);
    for (let k = 0; k < W; k += 3 * q) { const h = Math.max(1.5 * q, p[Math.min(p.length - 1, Math.floor((k / W) * p.length))]! * H * 0.94); g.fillStyle = k < fatto ? st.color : st.borderTopColor; g.fillRect(k, (H - h) / 2, 2 * q, h); }
  });
  useEffect(() => { if (!vicino) return; let vivo = true; void suono(x.id).then((b) => { if (vivo) { punti.current = onda(b, x.id, 600); disegna(); } }).catch(() => { /* lo dice chi prova ad ascoltarlo */ }); const o = new ResizeObserver(disegna); if (tela.current) o.observe(tela.current); return () => { vivo = false; o.disconnect(); }; }, [vicino, x.id, disegna]);
  useEffect(() => { disegna(); if (!suona || !mio) return; let id = 0; const giro = (): void => { disegna(); id = requestAnimationFrame(giro); }; id = requestAnimationFrame(giro); return () => cancelAnimationFrame(id); }, [suona, mio, disegna]);
  return <span ref={r} className="onda-suono" onPointerDown={(e) => { if (e.button || !x.secondi) return; const b = e.currentTarget.getBoundingClientRect(); l.vai(x.id, Math.max(0, Math.min(0.999, (e.clientX - b.left) / b.width)) * x.secondi); }}><canvas ref={tela} aria-hidden="true" /></span>;
}

/** Quanto forte si sente la voce mentre si registra. */
export function Livello({ r }: { r: Registrazione }): ReactElement {
  const i = useRef<HTMLElement>(null), [s, set] = useState(0);
  useEffect(() => { const t0 = performance.now(), id = setInterval(() => { if (i.current) i.current.style.width = `${Math.round(r.livello() * 100)}%`; set(Math.floor((performance.now() - t0) / 1000)); }, 90); return () => clearInterval(id); }, [r]);
  return <span className="livello" role="status" aria-label="Sto registrando"><b /><span><i ref={i} /></span>{orologio(s, false)}</span>;
}
