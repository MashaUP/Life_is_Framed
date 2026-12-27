// Ritaglio della foto: si vede sempre l'originale intero, la parte fuori resta solo in ombra. L'originale non viene mai tagliato davvero.
import { perEditor } from '../../dati/risorse.ts';
import { girata } from '../../disegno/foto.ts';
import { contieni, limita } from '../../nucleo/geometria.ts';
import { giraRitaglio, modificaRitaglio, specchiaFoto } from '../../modelli/pagine.ts';
import { trova } from '../../modelli/operazioni.ts';
import type { ElFoto, Id, Punto, Rett } from '../../nucleo/tipi.ts';
import type { Gesto, Tavolo } from './tavolo.ts';

type Lato = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'dentro';

export class Ritaglio {
  private readonly t: Tavolo;
  foto: Id | null = null;
  r: Rett = { x: 0, y: 0, w: 1, h: 1 };
  giri: ElFoto['giri'] = 0;
  specchio = false;
  /** Proporzioni bloccate (larghezza/altezza in pixel); 0 = libere. */
  rapporto = 0;
  private readonly sentono = new Set<() => void>();
  constructor(t: Tavolo) { this.t = t; }
  iscrivi = (f: () => void): (() => void) => { this.sentono.add(f); return () => { this.sentono.delete(f); }; };
  versione = 0;
  private emetti(): void { this.versione++; for (const f of this.sentono) f(); this.t.aggiorna(false); }

  cambiato(): void {
    const { ed } = this.t;
    if (ed.stato.strumento !== 'ritaglia') { this.foto = null; return; }
    if (this.foto) return;
    const f = ed.fotoAttiva; if (!f) { queueMicrotask(() => ed.usa('seleziona')); return; }
    this.foto = f.id; this.r = f.ritaglio; this.giri = f.giri; this.specchio = f.specchio; this.rapporto = 0; this.versione++;
  }
  private get el(): ElFoto | undefined { const f = trova(this.t.ed.pagina, this.foto); return f?.tipo === 'foto' ? f : undefined; }
  get misure(): { w: number; h: number } { const f = this.el; if (!f) return { w: 1, h: 1 }; const o = girata({ giri: this.giri, origine: f.origine }); return { w: Math.round(o.w * this.r.w), h: Math.round(o.h * this.r.h) }; }
  /** Dove sta la foto intera sullo schermo. */
  private campo(): Rett { const f = this.el!, o = girata({ giri: this.giri, origine: f.origine }), m = this.t.w < 640 ? 22 : 46, c = contieni(o.w, o.h, this.t.w - 2 * m, this.t.h - 2 * m); return { x: c.x + m, y: c.y + m, w: c.w, h: c.h }; }

  gira(): void { this.r = giraRitaglio(this.r); this.giri = ((this.giri + 1) % 4) as ElFoto['giri']; if (this.rapporto) this.rapporto = 1 / this.rapporto; this.emetti(); }
  specchia(): void { const n = specchiaFoto({ ritaglio: this.r, giri: this.giri, specchio: this.specchio }); this.r = n.ritaglio; this.giri = n.giri; this.specchio = n.specchio; this.emetti(); }
  azzera(): void { this.r = { x: 0, y: 0, w: 1, h: 1 }; this.rapporto = 0; this.emetti(); }
  blocca(rapporto: number): void {
    this.rapporto = rapporto; const f = this.el;
    if (rapporto && f) { const o = girata({ giri: this.giri, origine: f.origine }), q = (rapporto * o.h) / o.w, cx = this.r.x + this.r.w / 2, cy = this.r.y + this.r.h / 2; let w = this.r.w, h = w / q; if (h > this.r.h) { h = this.r.h; w = h * q; } const k = Math.min(1 / w, 1 / h, Math.max(this.r.w / w, this.r.h / h)); w = Math.min(1, w * k); h = Math.min(1, h * k); this.r = { x: limita(cx - w / 2, 0, 1 - w), y: limita(cy - h / 2, 0, 1 - h), w, h }; }
    this.emetti();
  }
  applica(): void { const f = this.el, { ed } = this.t; if (f) ed.modifica('Ritaglia', (p) => modificaRitaglio(p, f, { ritaglio: this.r, giri: this.giri, specchio: this.specchio })); this.foto = null; ed.usa('seleziona', { adatta: true }); this.t.adatta(); }
  annulla(): void { this.foto = null; this.t.ed.usa('seleziona'); this.t.adatta(); }

  private a(s: Punto): Lato | null {
    if (!this.el) return null;
    const c = this.campo(), x0 = c.x + this.r.x * c.w, y0 = c.y + this.r.y * c.h, x1 = x0 + this.r.w * c.w, y1 = y0 + this.r.h * c.h, d = this.t.puntatore.tipo === 'touch' ? 26 : 13, vx = Math.abs(s.x - x0) < d ? 'w' : Math.abs(s.x - x1) < d ? 'e' : '', vy = Math.abs(s.y - y0) < d ? 'n' : Math.abs(s.y - y1) < d ? 's' : '';
    if (s.x < x0 - d || s.x > x1 + d || s.y < y0 - d || s.y > y1 + d) return null;
    return (vy + vx || 'dentro') as Lato;
  }
  cursore(s: Punto): string { const l = this.a(s); return !l ? 'default' : l === 'dentro' ? 'move' : l === 'n' || l === 's' ? 'ns-resize' : l === 'e' || l === 'w' ? 'ew-resize' : l === 'nw' || l === 'se' ? 'nwse-resize' : 'nesw-resize'; }

  inizia(s: Punto): Gesto | null {
    const l = this.a(s), f = this.el; if (!l || !f) return null;
    const c = this.campo(), r0 = this.r, o = girata({ giri: this.giri, origine: f.origine }), q = this.rapporto ? (this.rapporto * o.h) / o.w : 0, MIN = 0.04;
    return { muovi: () => {
      const p = this.t.puntatore.s, dx = (p.x - s.x) / c.w, dy = (p.y - s.y) / c.h;
      if (l === 'dentro') { this.r = { ...r0, x: limita(r0.x + dx, 0, 1 - r0.w), y: limita(r0.y + dy, 0, 1 - r0.h) }; this.emetti(); return; }
      let x0 = r0.x, y0 = r0.y, x1 = r0.x + r0.w, y1 = r0.y + r0.h;
      if (l.includes('w')) x0 = limita(x0 + dx, 0, x1 - MIN); if (l.includes('e')) x1 = limita(x1 + dx, x0 + MIN, 1); if (l.includes('n')) y0 = limita(y0 + dy, 0, y1 - MIN); if (l.includes('s')) y1 = limita(y1 + dy, y0 + MIN, 1);
      if (q) { // proporzioni bloccate: comanda il lato che si trascina, l'altro lo segue senza uscire dalla foto
        const larga = l === 'e' || l === 'w' || (l.length === 2 && (x1 - x0) / r0.w > (y1 - y0) / r0.h); let w = larga ? x1 - x0 : (y1 - y0) * q; w = Math.min(w, l.includes('w') ? r0.x + r0.w : 1 - r0.x, (l.includes('n') ? r0.y + r0.h : 1 - r0.y) * q); const h = w / q;
        x0 = l.includes('w') ? r0.x + r0.w - w : r0.x; y0 = l.includes('n') ? r0.y + r0.h - h : r0.y; x1 = x0 + w; y1 = y0 + h;
      }
      this.r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; this.emetti();
    }, annulla: () => { this.r = r0; this.emetti(); } };
  }

  disegna(g: CanvasRenderingContext2D): void {
    const f = this.el; if (!f) return;
    const img = perEditor.immagine(f.risorsa), c = this.campo(), r = this.r, x = c.x + r.x * c.w, y = c.y + r.y * c.h, w = r.w * c.w, h = r.h * c.h;
    const dw = this.giri % 2 ? c.h : c.w, dh = this.giri % 2 ? c.w : c.h;
    g.save(); g.translate(c.x + c.w / 2, c.y + c.h / 2); g.rotate((this.giri * Math.PI) / 2); if (this.specchio) g.scale(-1, 1);
    g.imageSmoothingQuality = 'high'; if (img) g.drawImage(img, -dw / 2, -dh / 2, dw, dh); g.restore();
    g.fillStyle = 'rgba(9,13,28,.68)'; g.beginPath(); g.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2); g.rect(x, y, w, h); g.fill('evenodd');
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.beginPath(); for (const k of [1, 2]) { g.moveTo(x + (w * k) / 3, y); g.lineTo(x + (w * k) / 3, y + h); g.moveTo(x, y + (h * k) / 3); g.lineTo(x + w, y + (h * k) / 3); } g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); g.lineWidth = 4; g.lineCap = 'round'; const L = Math.min(24, w / 3, h / 3);
    g.beginPath(); for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]] as const) { g.moveTo(cx + sx * L, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + sy * L); } g.moveTo(x + w / 2 - L / 2, y); g.lineTo(x + w / 2 + L / 2, y); g.moveTo(x + w / 2 - L / 2, y + h); g.lineTo(x + w / 2 + L / 2, y + h); g.moveTo(x, y + h / 2 - L / 2); g.lineTo(x, y + h / 2 + L / 2); g.moveTo(x + w, y + h / 2 - L / 2); g.lineTo(x + w, y + h / 2 + L / 2); g.stroke();
  }
}
