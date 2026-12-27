// Mappa del mondo disegnata a mano, senza rete e senza servizi esterni: nessuno sa quali luoghi ci sono sopra.
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Luogo } from '../../dati/tipi-dati.ts';
import { TERRE } from '../../modelli/mondo.ts';
import { limita } from '../../nucleo/geometria.ts';

const px = (lon: number): number => ((lon + 180) / 360) * 1000, py = (lat: number): number => ((90 - lat) / 180) * 500;
export function Mappa({ luoghi, scegli, apri }: { luoghi: readonly Luogo[]; /** Tocca la mappa per mettere un punto. */ scegli?: (lat: number, lon: number) => void; apri?: (l: Luogo) => void }): ReactElement {
  const qui = useMemo(() => luoghi.filter((l) => l.lat !== null && l.lon !== null), [luoghi]);
  // Parte già inquadrata sui luoghi salvati, con un po' d'aria intorno
  const [v, set] = useState(() => { if (!qui.length) return { x: 380, y: 60, w: 330 }; const xs = qui.map((l) => px(l.lon!)), ys = qui.map((l) => py(l.lat!)), w = limita(Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 2) * 1.6 + 70, 70, 1000); return { x: (Math.max(...xs) + Math.min(...xs)) / 2 - w / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 - w / 4, w }; });
  const r = useRef<SVGSVGElement>(null), presa = useRef<{ x: number; y: number; v: typeof v; mosso: boolean } | null>(null), h = v.w / 2;
  const sicura = (n: typeof v): typeof v => { const w = limita(n.w, 30, 1000); return { w, x: limita(n.x, -40, 1040 - w), y: limita(n.y, -20, 520 - w / 2) }; }, zoom = (k: number, cx = 0.5, cy = 0.5): void => set((a) => { const w = limita(a.w * k, 30, 1000); return sicura({ w, x: a.x + (a.w - w) * cx, y: a.y + ((a.w - w) / 2) * cy }); });
  const punto = (e: { clientX: number; clientY: number }): { x: number; y: number } => { const b = r.current!.getBoundingClientRect(); return { x: v.x + ((e.clientX - b.left) / b.width) * v.w, y: v.y + ((e.clientY - b.top) / b.height) * h }; };
  const s = v.w / 1000;
  return (
    <div className="mappa">
      <svg ref={r} viewBox={`${v.x} ${v.y} ${v.w} ${h}`} role="img" aria-label={`Mappa del mondo, ${qui.length} luoghi segnati`} onWheel={(e) => { const b = r.current!.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.18 : 0.85, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }}
        onPointerDown={(e) => { presa.current = { x: e.clientX, y: e.clientY, v, mosso: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const p = presa.current; if (!p) return; const b = r.current!.getBoundingClientRect(), dx = ((e.clientX - p.x) / b.width) * p.v.w, dy = ((e.clientY - p.y) / b.height) * (p.v.w / 2); if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) p.mosso = true; if (p.mosso) set(sicura({ ...p.v, x: p.v.x - dx, y: p.v.y - dy })); }}
        onPointerUp={(e) => { const p = presa.current; presa.current = null; if (p && !p.mosso && scegli) { const q = punto(e); scegli(90 - (q.y / 500) * 180, (q.x / 1000) * 360 - 180); } }} style={{ cursor: scegli ? 'crosshair' : 'grab' }}>
        <path d={TERRE} className="terre" strokeWidth={1.6 * s} />
        {qui.map((l) => <g key={l.id} transform={`translate(${px(l.lon!)} ${py(l.lat!)}) scale(${s * 1.15})`} className="segno" role={apri ? 'button' : undefined} tabIndex={apri ? 0 : undefined} aria-label={l.nome} onClick={(e) => { if (apri) { e.stopPropagation(); apri(l); } }} onKeyDown={(e) => { if (apri && e.key === 'Enter') apri(l); }} onPointerDown={(e) => { if (apri) e.stopPropagation(); }}><circle r="22" fill="transparent" /><path d="M0 0c-7-11-13-16-13-24a13 13 0 0 1 26 0c0 8-6 13-13 24z" /><circle cy="-24" r="4.6" className="buco" />{l.nome && v.w < 420 && <text y="16" textAnchor="middle">{l.nome}</text>}</g>)}
      </svg>
      <div className="zoom-mappa"><button type="button" className="pi mini" aria-label="Ingrandisci la mappa" onClick={() => zoom(0.7)}><Plus size={16} /></button><button type="button" className="pi mini" aria-label="Riduci la mappa" onClick={() => zoom(1.4)}><Minus size={16} /></button></div>
    </div>
  );
}
