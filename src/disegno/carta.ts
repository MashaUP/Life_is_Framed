// Carta, nastro adesivo, cornici e sfondi: tutto generato con il rumore, nessuna immagine esterna.
import { conAlfa, mescola } from '../nucleo/colore.ts';
import { casuale, nuvoleToriche, rumore1, rumoreTorico } from '../nucleo/rumore.ts';
import { cerchioMano, nastroAdesivo, pennellataPiena, strappo } from '../nucleo/tratto.ts';
import type { Punto, Sfondo, TipoCarta } from '../nucleo/tipi.ts';
import { segno, traccia } from './pennello.ts';
import { creaTela, Memoria, pesoTela, type Contesto, type Pennello, type Tela } from './tela.ts';

const trame = new Memoria<Tela>(24_000_000, (t) => { t.width = 0; });

type Trama = 'carta' | 'stropicciata' | 'sughero' | 'legno' | 'muro' | 'tela';
const LATO = 512;

/** Facce di un foglio stropicciato: ogni piega è il confine tra due zone inclinate in modo diverso. */
function pieghe(L: number, quante: number, seme: number): Float32Array {
  const r = casuale(seme), px: number[] = [], py: number[] = [], nx: number[] = [], ny: number[] = [], f = new Float32Array(L * L);
  for (let i = 0; i < quante; i++) { px.push(r() * L); py.push(r() * L); const a = r() * 6.283; nx.push(Math.cos(a)); ny.push(Math.sin(a)); }
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      // Lo spostamento storce i confini: le pieghe vere non sono dritte.
      const u = x / L, v = y / L, qx = x + (nuvoleToriche(seme + 1, u, v, 6, 6, 2) - 0.5) * L * 0.16, qy = y + (nuvoleToriche(seme + 2, u, v, 6, 6, 2) - 0.5) * L * 0.16;
      let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0;
      for (let i = 0; i < quante; i++) {
        let dx = Math.abs(qx - px[i]!), dy = Math.abs(qy - py[i]!);
        dx = Math.min(dx, Math.abs(L - dx)); dy = Math.min(dy, Math.abs(L - dy));
        const d = dx * dx + dy * dy;
        if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; }
      }
      const orlo = Math.sqrt(d2) - Math.sqrt(d1), luce = (nx[i1]! + ny[i1]!) * 0.7, altra = (nx[i2]! + ny[i2]!) * 0.7;
      f[y * L + x] = luce * 0.13 * Math.min(1, orlo / 26) + (luce - altra) * 0.34 * Math.exp(-orlo / (L * 0.0042));
    }
  }
  return f;
}

/** Trama ripetibile, grande 512 unità. «s» è la risoluzione (1 o 2). */
function trama(tipo: Trama, s: number): Tela {
  return trame.prendi(`${tipo}|${s}`, () => {
    const L = LATO * s, { tela, g } = creaTela(L, L), d = g.createImageData(L, L), dati = d.data, T = (seme: number, u: number, v: number, larga: number, alta: number): number => rumoreTorico(seme, (u * LATO) / larga, (v * LATO) / alta, Math.max(1, Math.round(LATO / larga)), Math.max(1, Math.round(LATO / alta)));
    // Le pieghe si calcolano una volta sola a bassa risoluzione: sono morbide per natura.
    const P = 384, grandi = tipo === 'stropicciata' ? pieghe(P, 13, 3) : null, piccole = grandi ? pieghe(P, 46, 8) : null;
    for (let y = 0; y < L; y++) {
      for (let x = 0; x < L; x++) {
        const i = (y * L + x) * 4, u = x / L, v = y / L;
        let n: number; // -1 scuro … +1 chiaro
        if (tipo === 'carta' || tipo === 'stropicciata') {
          n = (nuvoleToriche(21, u, v, 9, 9, 3) - 0.5) * 0.3 + (T(22, u, v, 1.6, 1.6) - 0.5) * 0.2 + (T(23, u, v, 8, 2) - 0.5) * 0.09 + (T(24, u, v, 2, 8) - 0.5) * 0.09;
          if (grandi && piccole) { const q = Math.min(P - 1, Math.floor(v * P)) * P + Math.min(P - 1, Math.floor(u * P)); n += grandi[q]! + piccole[q]! * 0.5; }
        } else if (tipo === 'sughero') {
          const a = T(31, u, v, 4, 4), b = T(32, u, v, 8, 8), c = T(33, u, v, 2, 2);
          n = (a - 0.5) * 0.9 + (b - 0.5) * 0.7 + (c - 0.5) * 0.5 - (a > 0.78 ? 0.55 : 0) + (b > 0.8 ? 0.4 : 0);
        } else if (tipo === 'legno') {
          const righe = 6, asse = Math.floor(v * righe), vv = (v * righe) % 1, g0 = nuvoleToriche(41 + asse, u, vv + Math.sin(u * Math.PI * 4 + asse * 2) * 0.03, 3, 15, 4), venatura = Math.abs(((g0 * 9) % 1) - 0.5) * 2;
          n = (venatura - 0.5) * 0.5 + (T(45, u, v, 2, 8) - 0.5) * 0.22 + (((asse * 37) % 10) / 10 - 0.5) * 0.3;
          if (vv < 0.016) n = -1.3; else if (vv < 0.03) n += 0.35;
        } else if (tipo === 'muro') {
          n = (nuvoleToriche(51, u, v, 5, 5, 4) - 0.5) * 0.7 + (T(52, u, v, 3, 3) - 0.5) * 0.18 + (T(53, u, v, 1.4, 1.4) - 0.5) * 0.14;
        } else n = (T(61, u, v, 2, 2) - 0.5) * 0.4;
        const c = n > 0 ? 255 : 0;
        dati[i] = c; dati[i + 1] = c; dati[i + 2] = c; dati[i + 3] = Math.min(255, Math.abs(n) * (n > 0 ? 120 : 150));
      }
    }
    g.putImageData(d, 0, 0);
    return tela;
  }, pesoTela);
}

/** Stende una trama dentro il percorso già tracciato (o sul rettangolo dato). */
function stendi(c: Contesto, tipo: Trama, forza: number, forma: Path2D | null, x: number, y: number, w: number, h: number): void {
  const { g } = c, s = c.k > 1.35 ? 2 : 1, p = g.createPattern(trama(tipo, s), 'repeat');
  if (!p) return;
  g.save();
  p.setTransform(new DOMMatrix([1 / s, 0, 0, 1 / s, x, y]));
  g.fillStyle = p; g.globalAlpha *= forza;
  if (forma) g.fill(forma); else g.fillRect(x, y, w, h);
  g.restore();
}

const forma = (p: readonly Punto[]): Path2D => { const f = new Path2D(); traccia(f, p, true); return f; };

/** Ombra morbida a terra, più staccata in basso. */
function ombraSotto(c: Contesto, f: Path2D, forza: number, alza = 1): void {
  if (forza <= 0) return;
  const { g } = c;
  g.save(); g.fillStyle = '#000';
  g.shadowColor = `rgba(4,7,18,${0.5 * forza})`; g.shadowBlur = 26 * alza * c.k; g.shadowOffsetX = 3 * alza * c.k; g.shadowOffsetY = 10 * alza * c.k; g.fill(f);
  g.shadowColor = `rgba(4,7,18,${0.42 * forza})`; g.shadowBlur = 5 * c.k; g.shadowOffsetX = 1 * c.k; g.shadowOffsetY = 2 * c.k; g.fill(f);
  g.restore();
}

/** Pezzo di nastro adesivo di carta, centrato in (x, y). */
export function nastro(c: Contesto, x: number, y: number, w: number, h: number, rot: number, colore: string, seme: number, opaco = 0.82): void {
  const { g } = c, f = forma(nastroAdesivo(w, h, seme)), r = casuale(seme + 5);
  g.save(); g.translate(x, y); g.rotate((rot * Math.PI) / 180);
  g.save(); g.shadowColor = 'rgba(4,7,18,.28)'; g.shadowBlur = 5 * c.k; g.shadowOffsetY = 1.5 * c.k; g.fillStyle = conAlfa(colore, opaco); g.fill(f); g.restore();
  g.save(); g.clip(f);
  stendi(c, 'stropicciata', 0.5, null, -w / 2, -h / 2, w, h);
  // Riflessi trasversali, leggeri
  for (let i = 0; i < Math.max(2, w / 70); i++) { const px = (r() - 0.5) * w; g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(60,45,25,.05)'; g.fillRect(px, -h, 3 + r() * 14, h * 2); }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(-w / 2, -h / 2, w, h * 0.16);
  g.restore(); g.restore();
}

export interface OpzioniCarta { ombra?: number; nastro?: boolean; coloreNastro?: string }

/** Foglio, biglietto o pezzo di nastro centrato nell'origine. */
export function carta(c: Contesto, tipo: TipoCarta, w: number, h: number, colore: string, seme: number, o: OpzioniCarta = {}): void {
  const { g } = c, om = o.ombra ?? 0.8;
  if (tipo === 'nastro') { nastro(c, 0, 0, w, h, 0, colore, seme, 0.9); return; }
  if (tipo === 'strappata' || tipo === 'quadretti' || tipo === 'righe') {
    const lati: [number, number, number, number] = tipo === 'righe' ? [0.1, 0, 0.2, 1] : tipo === 'quadretti' ? [0.8, 0.25, 0.9, 0.25] : [1, 0.8, 1, 0.8];
    const fuori = forma(strappo(w, h, seme, 1, lati)), dentro = forma(strappo(w - 5, h - 5, seme + 3, 1, lati));
    ombraSotto(c, fuori, om);
    g.fillStyle = mescola(colore, '#ffffff', 0.62); g.fill(fuori);
    g.save(); g.clip(fuori);
    g.fillStyle = colore; g.fill(dentro);
    if (tipo !== 'strappata') {
      const passo = tipo === 'quadretti' ? 25 : 40;
      g.lineWidth = 1.3; g.strokeStyle = tipo === 'quadretti' ? 'rgba(94,120,168,.34)' : 'rgba(94,120,168,.46)'; g.beginPath();
      for (let y = -h / 2 + passo * (tipo === 'righe' ? 1.6 : 0.8); y < h / 2; y += passo) { g.moveTo(-w / 2, y); g.lineTo(w / 2, y + rumore1(seme, y) * 0.6); }
      if (tipo === 'quadretti') for (let x = -w / 2 + passo * 0.7; x < w / 2; x += passo) { g.moveTo(x, -h / 2); g.lineTo(x, h / 2); }
      g.stroke();
      if (tipo === 'righe') { g.strokeStyle = 'rgba(205,92,102,.55)'; g.beginPath(); g.moveTo(-w / 2 + Math.min(62, w * 0.15), -h / 2); g.lineTo(-w / 2 + Math.min(62, w * 0.15), h / 2); g.stroke(); }
    }
    stendi(c, 'stropicciata', tipo === 'strappata' ? 0.85 : 0.5, null, -w / 2, -h / 2, w, h);
    velatura(g, w, h, 0.14);
    g.restore();
  } else if (tipo === 'foglietto') {
    const f = new Path2D(), a = 9;
    f.moveTo(-w / 2, -h / 2); f.lineTo(w / 2, -h / 2); f.lineTo(w / 2, h / 2 - a); f.quadraticCurveTo(w / 4, h / 2 + 1, 0, h / 2 - 1); f.quadraticCurveTo(-w / 4, h / 2, -w / 2, h / 2 - 3); f.closePath();
    ombraSotto(c, f, om, 0.8);
    g.save(); g.clip(f);
    const s = g.createLinearGradient(0, -h / 2, 0, h / 2); s.addColorStop(0, mescola(colore, '#000000', 0.07)); s.addColorStop(0.2, colore); s.addColorStop(1, mescola(colore, '#ffffff', 0.12));
    g.fillStyle = s; g.fillRect(-w / 2, -h / 2, w, h + 4); stendi(c, 'carta', 0.5, null, -w / 2, -h / 2, w, h); g.restore();
  } else if (tipo === 'etichetta') {
    const t = Math.min(h * 0.34, 46), f = new Path2D();
    f.moveTo(-w / 2 + t, -h / 2); f.lineTo(w / 2, -h / 2); f.lineTo(w / 2, h / 2); f.lineTo(-w / 2 + t, h / 2); f.lineTo(-w / 2, h / 2 - t); f.lineTo(-w / 2, -h / 2 + t); f.closePath();
    f.moveTo(-w / 2 + t * 0.75 + 7, 0); f.arc(-w / 2 + t * 0.75, 0, 7, 0, Math.PI * 2, true);
    ombraSotto(c, f, om, 0.7);
    g.save(); g.fillStyle = colore; g.fill(f, 'evenodd'); g.clip(f, 'evenodd'); stendi(c, 'carta', 0.9, null, -w / 2, -h / 2, w, h); g.restore();
    segno(g, cerchioMano(-w / 2 + t * 0.75, 0, 10, 10, seme, 1.05), { colore: 'rgba(90,60,35,.6)', spessore: 2.4, tremolio: 10, seme });
  } else {
    const f = new Path2D(); f.roundRect(-w / 2, -h / 2, w, h, 5);
    ombraSotto(c, f, om);
    g.save(); g.fillStyle = colore; g.fill(f); g.clip(f); stendi(c, 'carta', 0.8, null, -w / 2, -h / 2, w, h); velatura(g, w, h, 0.09); g.restore();
  }
  if (o.nastro) nastro(c, w * 0.02, -h / 2 - 2, Math.min(170, w * 0.42), 40, (casuale(seme)() - 0.5) * 9, o.coloreNastro ?? '#d9c7a3', seme + 9);
}

/** Ombreggiatura leggera agli angoli: toglie l'aspetto da rettangolo pieno. */
function velatura(g: Pennello, w: number, h: number, forza: number): void {
  const s = g.createRadialGradient(-w * 0.12, -h * 0.14, Math.min(w, h) * 0.18, 0, 0, Math.hypot(w, h) * 0.56);
  s.addColorStop(0, `rgba(255,255,255,${forza * 0.7})`); s.addColorStop(0.55, 'rgba(255,255,255,0)'); s.addColorStop(1, `rgba(70,50,30,${forza})`);
  g.fillStyle = s; g.fillRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 24);
}

/** Fondo dietro un testo o un'azione, centrato nell'origine. */
export function fondo(c: Contesto, tipo: 'striscia' | 'pennello' | 'nastro' | 'carta' | 'riquadro', w: number, h: number, colore: string, opacita: number, seme: number): void {
  const { g } = c;
  if (tipo === 'nastro') { nastro(c, 0, 0, w, h, 0, colore, seme, Math.min(1, opacita + 0.1)); return; }
  if (tipo === 'carta') { carta(c, 'strappata', w, h, colore, seme, { ombra: 0.6 }); return; }
  g.save();
  if (tipo === 'striscia') {
    const s = g.createLinearGradient(-w / 2, 0, w / 2, 0); s.addColorStop(0, conAlfa(colore, opacita)); s.addColorStop(0.55, conAlfa(colore, opacita * 0.72)); s.addColorStop(1, conAlfa(colore, 0));
    g.fillStyle = s; g.beginPath(); traccia(g, strappo(w, h, seme, 0.32, [0.5, 0, 0.5, 0.6]), true); g.fill();
  } else if (tipo === 'pennello') {
    g.fillStyle = conAlfa(colore, opacita);
    const p = new Path2D(); for (const x of pennellataPiena(w, h, seme)) traccia(p, x, true); g.fill(p);
  } else {
    g.fillStyle = conAlfa(colore, opacita); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 8); g.fill();
    segno(g, [{ x: -w / 2 + 3, y: -h / 2 + 2 }, { x: w / 2 - 2, y: -h / 2 - 1 }, { x: w / 2 + 1, y: h / 2 - 2 }, { x: -w / 2 - 1, y: h / 2 + 1 }, { x: -w / 2 + 2, y: -h / 2 - 2 }], { colore: 'rgba(255,255,255,.7)', spessore: 1.9, tremolio: 26, seme, passate: 1, punte: 0.3 });
  }
  g.restore();
}

// ── Sfondi di pagina ────────────────────────────────────────────────────────────────────────────────────────

export function sfondo(c: Contesto, s: Sfondo, w: number, h: number): void {
  const { g } = c;
  if (s.tipo === 'trasparente') return;
  g.save();
  g.fillStyle = s.colore; g.fillRect(0, 0, w, h);
  if (s.tipo === 'sfumatura') {
    const q = g.createLinearGradient(0, 0, w * 0.25, h); q.addColorStop(0, s.colore); q.addColorStop(1, s.colore2); g.fillStyle = q; g.fillRect(0, 0, w, h); stendi(c, 'carta', 0.28, null, 0, 0, w, h);
  } else if (s.tipo === 'carta') { stendi(c, 'stropicciata', 0.62, null, 0, 0, w, h); luceTavolo(g, w, h, 0.2); } else if (s.tipo === 'quaderno') {
    g.strokeStyle = conAlfa(s.colore2, 0.42); g.lineWidth = 1.6; g.beginPath(); for (let y = 118; y < h; y += 46) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
    g.strokeStyle = 'rgba(205,92,102,.5)'; g.beginPath(); g.moveTo(112, 0); g.lineTo(112, h); g.stroke();
    stendi(c, 'stropicciata', 0.5, null, 0, 0, w, h);
    for (let y = 96; y < h - 40; y += 128) { g.fillStyle = 'rgba(20,24,40,.82)'; g.beginPath(); g.arc(44, y, 13, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(44, y + 1, 14, 0.2, Math.PI - 0.2); g.stroke(); }
    luceTavolo(g, w, h, 0.16);
  } else if (s.tipo === 'sughero') { stendi(c, 'sughero', 1, null, 0, 0, w, h); luceTavolo(g, w, h, 0.42); } else if (s.tipo === 'legno') { stendi(c, 'legno', 1, null, 0, 0, w, h); luceTavolo(g, w, h, 0.5); } else if (s.tipo === 'muro') { stendi(c, 'muro', 0.9, null, 0, 0, w, h); luceTavolo(g, w, h, 0.4); }
  g.restore();
}

function luceTavolo(g: Pennello, w: number, h: number, forza: number): void {
  const s = g.createRadialGradient(w * 0.36, h * 0.28, Math.min(w, h) * 0.1, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62);
  s.addColorStop(0, `rgba(255,244,222,${forza * 0.34})`); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, `rgba(8,10,24,${forza})`);
  g.fillStyle = s; g.fillRect(0, 0, w, h);
}

export { forma as formaDi, ombraSotto, stendi, velatura };
export const liberaTrame = (): void => trame.svuota();
