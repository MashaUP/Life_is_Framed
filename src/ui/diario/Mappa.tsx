// Mappa del mondo disegnata a mano, senza rete e senza servizi esterni: nessuno sa quali luoghi ci sono sopra.
import { useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Luogo } from '../../dati/tipi-dati.ts';
import { TERRE } from '../../modelli/mondo.ts';
import { limita } from '../../nucleo/geometria.ts';
import { corpo } from '../usa.ts';

const px = (lon: number): number => ((lon + 180) / 360) * 1000, py = (lat: number): number => ((90 - lat) / 180) * 500;
/** Che cosa si vede: il centro e la larghezza, in unità della mappa. L'altezza viene dalla forma del riquadro. */
interface Vista { cx: number; cy: number; w: number }
export function Mappa({ luoghi, scegli, apri }: { luoghi: readonly Luogo[]; /** Tocca la mappa per mettere un punto. */ scegli?: (lat: number, lon: number) => void; apri?: (l: Luogo) => void }): ReactElement {
  const qui = useMemo(() => luoghi.filter((l) => l.lat !== null && l.lon !== null), [luoghi]), r = useRef<SVGSVGElement>(null), presa = useRef<{ x: number; y: number; v: Vista; mosso: boolean } | null>(null);
  const [box, setBox] = useState({ w: 800, h: 400 }), [v, set] = useState<Vista>({ cx: 545, cy: 142, w: 330 }), forma = box.w / box.h, h = v.w / forma, x = v.cx - v.w / 2, y = v.cy - h / 2;
  useLayoutEffect(() => {
    const e = r.current!, misura = (): { w: number; h: number } | null => { const b = e.getBoundingClientRect(); if (!b.width || !b.height) return null; const n = { w: b.width, h: b.height }; setBox(n); return n; }, b = misura();
    // Parte già inquadrata sui luoghi salvati, con un po' d'aria intorno
    if (qui.length) { const xs = qui.map((l) => px(l.lon!)), ys = qui.map((l) => py(l.lat!)), f = b ? b.w / b.h : 2; set({ cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, w: limita(Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * f) * 1.6 + 70, 70, Math.max(1000, 500 * f)) }); }
    const o = new ResizeObserver(() => { misura(); }); o.observe(e); return () => o.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- si inquadra una volta sola, all'apertura
  const tutto = Math.max(1000, 500 * forma), sicura = (n: Vista): Vista => { const w = limita(n.w, 30, tutto), q = w / forma; return { w, cx: w > 1080 ? 500 : limita(n.cx, w / 2 - 40, 1040 - w / 2), cy: q > 540 ? 250 : limita(n.cy, q / 2 - 20, 520 - q / 2) }; };
  const zoom = (k: number, fx = 0.5, fy = 0.5): void => set((a) => { const w = limita(a.w * k, 30, tutto), d = a.w - w; return sicura({ w, cx: a.cx + d * (fx - 0.5), cy: a.cy + (d / forma) * (fy - 0.5) }); });
  const punto = (e: { clientX: number; clientY: number }): { x: number; y: number } => { const b = r.current!.getBoundingClientRect(); return { x: x + ((e.clientX - b.left) / b.width) * v.w, y: y + ((e.clientY - b.top) / b.height) * h }; };
  const s = v.w / box.w; // quante unità della mappa fa un pixel: segni e linee restano della stessa misura a ogni ingrandimento
  return (
    <div className="mappa">
      <svg ref={r} viewBox={`${x} ${y} ${v.w} ${h}`} role="img" aria-label={`Mappa del mondo, ${qui.length} luoghi segnati`} onWheel={(e) => { const b = r.current!.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.18 : 0.85, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }}
        onPointerDown={(e) => { presa.current = { x: e.clientX, y: e.clientY, v, mosso: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const p = presa.current; if (!p) return; const b = r.current!.getBoundingClientRect(), dx = ((e.clientX - p.x) / b.width) * p.v.w, dy = ((e.clientY - p.y) / b.height) * (p.v.w / forma); if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) p.mosso = true; if (p.mosso) set(sicura({ ...p.v, cx: p.v.cx - dx, cy: p.v.cy - dy })); }}
        onPointerUp={(e) => { const p = presa.current; presa.current = null; if (p && !p.mosso && scegli) { const q = punto(e); scegli(90 - (q.y / 500) * 180, (q.x / 1000) * 360 - 180); } }} style={{ cursor: scegli ? 'crosshair' : 'grab' }}>
        <path d={TERRE} className="terre" strokeWidth={1.8 * s} />
        {qui.map((l) => <g key={l.id} transform={`translate(${px(l.lon!)} ${py(l.lat!)}) scale(${s * 1.1 * corpo()})`} className="segno" role={apri ? 'button' : undefined} tabIndex={apri ? 0 : undefined} aria-label={l.nome} onClick={(e) => { if (apri) { e.stopPropagation(); apri(l); } }} onKeyDown={(e) => { if (apri && e.key === 'Enter') apri(l); }} onPointerDown={(e) => { if (apri) e.stopPropagation(); }}><circle r="22" fill="transparent" /><path d="M0 0c-7-11-13-16-13-24a13 13 0 0 1 26 0c0 8-6 13-13 24z" /><circle cy="-24" r="4.6" className="buco" />{l.nome && v.w < 420 && <text y="16" textAnchor="middle" fontSize={13} strokeWidth={4}>{l.nome}</text>}</g>)}
      </svg>
      <div className="zoom-mappa"><button type="button" className="pi mini" aria-label="Ingrandisci la mappa" onClick={() => zoom(0.7)}><Plus size={16} /></button><button type="button" className="pi mini" aria-label="Riduci la mappa" onClick={() => zoom(1.4)}><Minus size={16} /></button></div>
    </div>
  );
}
