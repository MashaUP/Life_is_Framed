// Disegno a mano libera: penna, matita, pennarello, evidenziatore e gomma. La penna del tablet porta la pressione, il mouse la imita con la velocità.
import { disegnaContenuto, riquadroTratti } from '../../disegno/elementi.ts';
import { perEditor } from '../../dati/risorse.ts';
import { matriceDi } from '../../disegno/contorno.ts';
import { toccato } from '../../disegno/misure.ts';
import { aggiungi, cambia } from '../../modelli/operazioni.ts';
import { limita } from '../../nucleo/geometria.ts';
import { applica, inversa, per, scala, sposta, IDENTITA, type Matrice } from '../../nucleo/matrice.ts';
import type { ElDisegno, Punto, Tratto } from '../../nucleo/tipi.ts';
import { creaDisegno } from '../../nucleo/valori.ts';
import { avvisa } from '../avvisi.tsx';
import type { Gesto, Tavolo } from './tavolo.ts';

export class Matita {
  private readonly t: Tavolo;
  private viva: { tratto: Tratto; m: Matrice; scala: number } | null = null;
  constructor(t: Tavolo) { this.t = t; }

  inizia(q: Punto, e: PointerEvent): Gesto | null {
    const { ed } = this.t, { matita } = ed.stato, gomma = matita.strumento === 'gomma';
    let base = ed.scelto?.tipo === 'disegno' && !ed.scelto.bloccato ? ed.scelto : null;
    if (gomma) {
      const p = ed.pagina, sotto = [...p.elementi].reverse().find((x): x is ElDisegno => x.tipo === 'disegno' && x.visibile && !x.bloccato && toccato(x, p, q, 20 / ed.stato.vista.zoom, perEditor.maschera));
      base = sotto ?? base; if (!base) { avvisa('La gomma cancella i tratti disegnati a mano: qui non ce ne sono.'); return null; }
      if (ed.scelto?.id !== base.id) ed.scegli([base.id]);
    }
    const m = base ? matriceDi(base) : IDENTITA, inv = inversa(m), k = base?.scala ?? 1, tratto: Tratto = { strumento: matita.strumento, colore: matita.colore, spessore: matita.spessore / k, opacita: matita.opacita, punti: [] };
    let u: (Punto & { t: number }) | null = null, forza = 0.5;
    const metti = (ev: PointerEvent): void => {
      const z = applica(inv, this.t.aPagina(this.t.suPalco(ev))), min = 1.1 / (ed.stato.vista.zoom * k);
      if (u && Math.hypot(z.x - u.x, z.y - u.y) < min) return;
      // Senza penna: più si va veloci, più il tratto si assottiglia
      if (ev.pointerType === 'pen' && ev.pressure > 0) forza = ev.pressure; else if (u) { const v = (Math.hypot(z.x - u.x, z.y - u.y) * ed.stato.vista.zoom * k) / Math.max(1, ev.timeStamp - u.t); forza += (limita(0.82 - v * 0.2, 0.26, 0.82) - forza) * 0.24; }
      tratto.punti.push(Math.round(z.x * 100) / 100, Math.round(z.y * 100) / 100, Math.round(forza * 100) / 100); u = { ...z, t: ev.timeStamp };
    };
    metti(e); this.viva = { tratto, m, scala: k };
    return {
      cursore: 'none', muovi: (_, ev) => { for (const c of ev.getCoalescedEvents?.() ?? [ev]) metti(c); }, annulla: () => { this.viva = null; },
      fine: () => { this.viva = null; if (tratto.punti.length === 3) { const [x, y, f] = tratto.punti as [number, number, number]; tratto.punti.push(x + 0.1, y + 0.1, f); } if (gomma) { ed.modifica('Gomma', (p) => cambia(p, [base!.id], (x) => ({ ...(x as ElDisegno), tratti: [...(x as ElDisegno).tratti, tratto] }))); return; } this.aggiungi(base, tratto); },
    };
  }

  /** Aggiunge il tratto e ricentra l'elemento, così rotazione e scala avvengono intorno al disegno. */
  private aggiungi(base: ElDisegno | null, tratto: Tratto): void {
    const { ed } = this.t, tratti = [...(base?.tratti ?? []), tratto], r = riquadroTratti(tratti), c = { x: r.x + r.w / 2, y: r.y + r.h / 2 }, centrati = tratti.map((t) => ({ ...t, punti: t.punti.map((v, i) => (i % 3 === 0 ? Math.round((v - c.x) * 100) / 100 : i % 3 === 1 ? Math.round((v - c.y) * 100) / 100 : v)) }));
    if (base) { const q = applica(matriceDi(base), c); ed.modifica('Disegna', (p) => cambia(p, [base.id], (e) => ({ ...(e as ElDisegno), x: q.x, y: q.y, tratti: centrati }))); return; }
    const n = creaDisegno({ x: c.x, y: c.y, tratti: centrati }); ed.modifica('Disegna', (p) => aggiungi(p, [n]), null, [n.id]);
  }

  disegna(g: CanvasRenderingContext2D): void {
    const { t } = this, s = t.ed.stato, v = s.vista;
    if (this.viva) {
      const { tratto, m } = this.viva, tot = per(per(sposta(v.x, v.y), scala(v.zoom)), m);
      g.save(); g.transform(tot[0], tot[1], tot[2], tot[3], tot[4], tot[5]);
      const mostra = tratto.strumento === 'gomma' ? { ...tratto, strumento: 'pennarello' as const, colore: '#ff94a4', opacita: 0.5 } : tratto.strumento === 'matita' ? { ...tratto, strumento: 'penna' as const, opacita: tratto.opacita * 0.8 } : tratto;
      disegnaContenuto({ g, k: v.zoom * t.dpr, pagina: t.ed.pagina, risorse: perEditor, tempo: 0, animato: false, finale: false }, creaDisegno({ tratti: [mostra] }));
      g.restore();
    }
    const p = t.puntatore; if (!p.dentro) return;
    const r = Math.max(2.5, (s.matita.spessore * v.zoom) / 2); g.beginPath(); g.arc(p.s.x, p.s.y, r, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = 'rgba(9,13,28,.5)'; g.stroke(); g.lineWidth = 1.3; g.strokeStyle = s.matita.strumento === 'gomma' ? '#ff94a4' : '#fff'; g.stroke();
  }
}
