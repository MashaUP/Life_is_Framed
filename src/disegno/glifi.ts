// Tasti del controller, del mouse e della tastiera, disegnati da zero: dischi tratteggiati a pastello, anelli ripassati a mano, tasti.
import { conAlfa, leggibileSu, luce } from '../nucleo/colore.ts';
import { famigliaCss } from '../nucleo/font.ts';
import { casuale } from '../nucleo/rumore.ts';
import type { Glifo, Punto, StileGlifo } from '../nucleo/tipi.ts';
import { cerchioMano } from '../nucleo/tratto.ts';
import { disegno } from '../modelli/disegni.ts';
import { percorso } from './percorsi.ts';
import { segno, traccia } from './pennello.ts';
import { creaTela, Memoria, pesoTela, type Contesto, type Pennello, type Tela } from './tela.ts';

const dischi = new Memoria<Tela>(6_000_000, (t) => { t.width = 0; });

/** Disco riempito a pastello: tratti diagonali che lasciano intravedere la foto. */
function disco(lato: number, colore: string, seme: number): Tela {
  return dischi.prendi(`${lato}|${colore}|${seme % 6}`, () => {
    const { tela, g } = creaTela(lato, lato), r = casuale((seme % 6) + 3), c = lato / 2, R = lato * 0.455;
    g.fillStyle = colore;
    g.beginPath(); traccia(g, cerchioMano(c, c, R, R, (seme % 6) + 11, 1), true); g.fill();
    // Tratti che escono appena dal bordo
    g.save(); g.translate(c, c); g.rotate(-0.62); g.lineCap = 'round'; g.strokeStyle = colore;
    for (let i = 0; i < 9; i++) { const y = (-0.96 + (i / 8) * 1.92) * R, m = Math.sqrt(Math.max(0, R * R - y * y)); g.lineWidth = lato * (0.02 + r() * 0.03); g.beginPath(); g.moveTo(-m - r() * lato * 0.02, y); g.lineTo(m + r() * lato * 0.035, y + (r() - 0.5) * 3); g.stroke(); }
    // Graffi vuoti nella stessa direzione
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      const y = (r() * 2 - 1) * R, m = Math.sqrt(Math.max(0, R * R - y * y)), da = -m + r() * m * 1.4, l = m * (0.25 + r() * 0.8);
      g.globalAlpha = 0.16 + r() * 0.5; g.lineWidth = lato * (0.004 + r() * 0.014);
      g.beginPath(); g.moveTo(da, y); g.quadraticCurveTo(da + l / 2, y + (r() - 0.5) * lato * 0.02, da + l, y + (r() - 0.5) * lato * 0.03); g.stroke();
    }
    g.restore();
    return tela;
  }, pesoTela);
}

const COLORI_TASTI: Record<string, string> = { A: '#7fc58a', B: '#e2747a', X: '#7da7e6', Y: '#e8c263' };

/** Disegna un tasto centrato in (x, y). */
export function disegnaGlifo(c: Contesto, glifo: Glifo, s: StileGlifo, x: number, y: number, seme: number, evidenza = false): void {
  const { g } = c, D = s.dimensione, R = D / 2;
  if (D <= 0) return;
  g.save();
  g.translate(x, y);
  if (evidenza) { g.shadowColor = conAlfa(s.colore, 0.9); g.shadowBlur = D * 0.35 * c.k; }
  const tondo = glifo.genere !== 'tasto' && !(glifo.genere === 'lettera' && glifo.valore.length > 1);
  let segnoColore = s.coloreSegno;
  if (s.aspetto === 'tasto' || glifo.genere === 'tasto') {
    const w = Math.max(D, larghezzaTasto(glifo, D)), h = D * 0.94;
    g.fillStyle = s.aspetto === 'anello' ? conAlfa(s.colore, 0.1) : s.colore;
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, D * 0.2); g.fill();
    if (s.aspetto === 'anello') { g.strokeStyle = s.colore; g.lineWidth = D * 0.055; g.stroke(); } else { g.shadowColor = 'transparent'; g.fillStyle = conAlfa('#000000', 0.16); g.beginPath(); g.roundRect(-w / 2, h / 2 - D * 0.13, w, D * 0.13, [0, 0, D * 0.2, D * 0.2]); g.fill(); }
  } else if (s.aspetto === 'pieno') {
    const lato = Math.max(16, Math.min(512, Math.round((D * 1.1 * c.k) / 8) * 8)), t = disco(lato, s.colore, seme), w = D * 1.1 * (tondo ? 1 : 1.12);
    g.drawImage(t, -w / 2, -D * 0.55, w, D * 1.1);
  } else if (s.aspetto === 'pulito') {
    g.fillStyle = s.colore; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
  } else if (s.aspetto === 'colore') {
    const k = COLORI_TASTI[glifo.valore] ?? s.colore;
    g.fillStyle = '#10131f'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = k; g.lineWidth = D * 0.06; g.beginPath(); g.arc(0, 0, R * 0.92, 0, Math.PI * 2); g.stroke(); segnoColore = k;
  } else {
    // anello: fondo scuro leggero e due giri di gesso
    g.fillStyle = conAlfa(luce(s.colore) > 0.4 ? '#0b0f1c' : '#ffffff', 0.34); g.beginPath(); g.arc(0, 0, R * 0.92, 0, Math.PI * 2); g.fill();
    segno(g, cerchioMano(0, 0, R * 0.9, R * 0.9, seme + 2, 1.12), { colore: s.colore, spessore: D * 0.055, tremolio: 14, seme });
    segno(g, cerchioMano(0, 0, R * 0.93, R * 0.9, seme + 40, 0.8), { colore: s.colore, spessore: D * 0.03, tremolio: 26, seme: seme + 5 });
  }
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  figura(g, glifo, D, s.aspetto === 'pieno' || s.aspetto === 'pulito' || s.aspetto === 'tasto' ? (luce(segnoColore) > 0.4 && luce(s.colore) > 0.4 ? leggibileSu(s.colore) : segnoColore) : s.aspetto === 'colore' ? segnoColore : s.coloreSegno, s.aspetto, seme);
  g.restore();
}

function larghezzaTasto(glifo: Glifo, D: number): number { return glifo.valore.length <= 2 ? D : D * (0.55 + glifo.valore.length * 0.27); }

export const larghezzaGlifo = (glifo: Glifo, s: StileGlifo): number => (glifo.genere === 'tasto' || s.aspetto === 'tasto' ? Math.max(s.dimensione, larghezzaTasto(glifo, s.dimensione)) : s.dimensione * (glifo.genere === 'lettera' && glifo.valore.length > 1 ? 1.12 : 1));

function figura(g: Pennello, glifo: Glifo, D: number, colore: string, aspetto: StileGlifo['aspetto'], seme: number): void {
  g.fillStyle = colore; g.strokeStyle = colore; g.lineCap = 'round'; g.lineJoin = 'round';
  if (glifo.genere === 'lettera' || glifo.genere === 'tasto') {
    const n = glifo.valore.length, corpo = D * (glifo.genere === 'tasto' ? (n === 1 ? 0.56 : 0.36) : n > 1 ? 0.45 : aspetto === 'anello' ? 0.66 : 0.6), f = aspetto === 'anello' ? 'patrick-hand-400' : 'fredoka-600';
    g.font = `${corpo}px ${famigliaCss(f)}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const m = g.measureText(glifo.valore), su = m.actualBoundingBoxAscent, giu = m.actualBoundingBoxDescent;
    g.fillText(glifo.valore, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (su - giu) / 2);
    if (aspetto === 'anello') { g.lineWidth = D * 0.012; g.strokeText(glifo.valore, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (su - giu) / 2); }
  } else if (glifo.genere === 'freccia') {
    if (glifo.valore === 'croce') { const a = D * 0.1, b = D * 0.29; g.beginPath(); for (const [x, y] of [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]] as const) g.lineTo(x, y); g.closePath(); g.fill(); return; }
    g.rotate({ su: 0, destra: Math.PI / 2, giu: Math.PI, sinistra: -Math.PI / 2 }[glifo.valore] ?? 0);
    const t: Punto[][] = [[{ x: 0, y: D * 0.25 }, { x: 0, y: -D * 0.22 }], [{ x: -D * 0.18, y: -D * 0.05 }, { x: 0, y: -D * 0.24 }, { x: D * 0.18, y: -D * 0.05 }]];
    for (const p of t) segno(g, p, { colore, spessore: D * 0.095, tremolio: 6, seme, punte: 0.2 });
  } else if (glifo.genere === 'forma') {
    // Triangolo, quadrato, cerchio e croce, tracciati a mano
    const r = D * 0.23, l: Punto[][] = glifo.valore === 'triangolo' ? [[{ x: 0, y: -r * 1.08 }, { x: r * 1.06, y: r * 0.78 }, { x: -r * 1.06, y: r * 0.78 }]] : glifo.valore === 'quadrato' ? [[{ x: -r * 0.9, y: -r * 0.9 }, { x: r * 0.9, y: -r * 0.9 }, { x: r * 0.9, y: r * 0.9 }, { x: -r * 0.9, y: r * 0.9 }]] : glifo.valore === 'cerchio' ? [cerchioMano(0, 0, r, r, seme + 1, 1)] : [[{ x: -r * 0.88, y: -r * 0.88 }, { x: r * 0.88, y: r * 0.88 }], [{ x: r * 0.88, y: -r * 0.88 }, { x: -r * 0.88, y: r * 0.88 }]];
    for (const [i, p] of l.entries()) segno(g, p, { colore, spessore: D * 0.062, tremolio: aspetto === 'pulito' ? 0 : 14, seme: seme + i, chiusa: glifo.valore !== 'croce', punte: 0.12, varia: 0.2 });
  } else if (glifo.genere === 'mouse') {
    const w = D * 0.36, h = D * 0.52;
    g.lineWidth = D * 0.055; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, w / 2); g.stroke();
    g.beginPath(); g.moveTo(-w / 2, -h * 0.06); g.lineTo(w / 2, -h * 0.06); g.moveTo(0, -h / 2); g.lineTo(0, -h * 0.06); g.stroke();
    if (glifo.valore === 'sinistro' || glifo.valore === 'destro') { const v = glifo.valore === 'sinistro' ? -1 : 1; g.beginPath(); g.moveTo(0, -h / 2); g.arc(0, -h / 2 + w / 2, w / 2, -Math.PI / 2, v < 0 ? Math.PI : 0, v < 0); g.lineTo((v * w) / 2, -h * 0.06); g.lineTo(0, -h * 0.06); g.closePath(); g.fill(); }
    if (glifo.valore === 'centro') { g.beginPath(); g.roundRect(-D * 0.045, -h * 0.4, D * 0.09, h * 0.26, D * 0.045); g.fill(); }
    if (glifo.valore === 'muovi') for (const a of [0, Math.PI]) { g.save(); g.rotate(a); g.beginPath(); g.moveTo(D * 0.27, -D * 0.06); g.lineTo(D * 0.34, 0); g.lineTo(D * 0.27, D * 0.06); g.stroke(); g.restore(); }
  } else icona(g, glifo.valore, D * 0.62, colore, D * 0.05, seme);
}

/** Disegno della libreria usato come icona, centrato nell'origine. */
export function icona(g: Pennello, chiave: string, lato: number, colore: string, spessore: number, seme: number, tremolio = 8): void {
  const v = disegno(chiave) ?? disegno('stella')!, k = lato / 100;
  g.save(); g.scale(k, k); g.translate(-50, -50);
  for (const l of v.linee) for (const p of percorso(l, seme)) segno(g, p.punti, { colore, spessore: spessore / k, tremolio, seme, chiusa: p.chiuso, punte: 0.25, varia: 0.2 });
  g.restore();
}
