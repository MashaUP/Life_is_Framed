// Come si posano i segni sulla tela: linee nette, tratto a mano, gesso, ombre, bagliori.
import { conAlfa } from '../nucleo/colore.ts';
import { nuvole } from '../nucleo/rumore.ts';
import { pennellate, type OpzioniMano } from '../nucleo/tratto.ts';
import type { Ombra, Punto } from '../nucleo/tipi.ts';
import { creaTela, type Contesto, type Pennello, type Tela } from './tela.ts';

export function traccia(g: Pennello | Path2D, p: readonly Punto[], chiusa = false): void {
  if (!p.length) return;
  g.moveTo(p[0]!.x, p[0]!.y);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i]!.x, p[i]!.y);
  if (chiusa) g.closePath();
}

/** Passa per i punti medi con curve quadratiche: la linea resta liscia anche ingrandita. */
export function tracciaMorbida(g: Pennello | Path2D, p: readonly Punto[], chiusa = false): void {
  const n = p.length;
  if (n < 3) { traccia(g, p, chiusa); return; }
  if (chiusa) {
    const a = p[n - 1]!, b = p[0]!;
    g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    for (let i = 0; i < n; i++) { const q = p[i]!, r = p[(i + 1) % n]!; g.quadraticCurveTo(q.x, q.y, (q.x + r.x) / 2, (q.y + r.y) / 2); }
    g.closePath();
  } else {
    g.moveTo(p[0]!.x, p[0]!.y);
    for (let i = 1; i < n - 1; i++) { const q = p[i]!, r = p[i + 1]!; g.quadraticCurveTo(q.x, q.y, (q.x + r.x) / 2, (q.y + r.y) / 2); }
    g.lineTo(p[n - 1]!.x, p[n - 1]!.y);
  }
}

export function pienoMorbido(p: readonly Punto[][]): Path2D {
  const s = new Path2D();
  for (const x of p) traccia(s, x, true);
  return s;
}

export interface Segno extends OpzioniMano { colore: string }

/** Linea tracciata a mano. */
export function segno(g: Pennello, linea: readonly Punto[], o: Segno): void {
  g.fillStyle = o.colore;
  if (o.tremolio <= 0 && (o.passate ?? 1) === 1) {
    g.beginPath(); tracciaMorbida(g, linea, o.chiusa); g.strokeStyle = o.colore; g.lineWidth = o.spessore; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
    return;
  }
  // Un pezzo per volta: così gli incroci tra passate non lasciano buchi.
  for (const x of pennellate(linea, o)) { g.beginPath(); traccia(g, x, true); g.fill(); }
}

/** Imposta un'ombra in unità di pagina (le ombre di Canvas non seguono la scala). */
export function ombra(c: Contesto, o: Ombra, forza = 1): void {
  c.g.shadowColor = o.attiva ? conAlfa(o.colore, 0.85 * forza) : 'transparent';
  c.g.shadowBlur = o.attiva ? o.sfoca * c.k : 0;
  c.g.shadowOffsetX = o.attiva ? o.dx * c.k : 0;
  c.g.shadowOffsetY = o.attiva ? o.dy * c.k : 0;
}

export function senzaOmbra(g: Pennello): void { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0; }

/** Disegna solo il bagliore di qualcosa, spostando l'originale fuori dalla tela. */
export function soloBagliore(c: Contesto, colore: string, sfoca: number, disegna: (g: Pennello) => void): void {
  const { g } = c, lontano = 20000;
  g.save();
  g.shadowColor = colore; g.shadowBlur = sfoca * c.k; g.shadowOffsetX = lontano; g.shadowOffsetY = 0;
  // Lo spostamento dell'ombra è in pixel veri e non risente della rotazione: si compensa sulla matrice.
  const m = g.getTransform();
  g.setTransform(m.a, m.b, m.c, m.d, m.e - lontano, m.f);
  disegna(g);
  g.restore();
}

let granaGesso: Tela | null = null;
/** Trama ripetibile che mangia il colore come il gesso sulla lavagna. */
export function tramaGesso(): Tela {
  if (granaGesso) return granaGesso;
  const L = 256, { tela, g } = creaTela(L, L), d = g.createImageData(L, L);
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      // Rumore stirato in diagonale, richiuso sui bordi
      const u = Math.min(x, L - x), v = Math.min(y, L - y), n = nuvole(5, (u + v * 0.6) / 3.1, (v - u * 0.5) / 7 + 40, 3), p = nuvole(9, u / 1.6, v / 1.6 + 90, 2), i = (y * L + x) * 4;
      d.data[i + 3] = Math.max(0, Math.min(255, (n * 0.62 + p * 0.38 - 0.47) * 1100));
    }
  }
  g.putImageData(d, 0, 0);
  granaGesso = tela;
  return tela;
}

/** Disegna su una tela a parte grande quanto la pagina, poi la posa. Serve per togliere colore (gesso, gomma, sagome) senza toccare la foto. */
export function aParte(c: Contesto, disegna: (g: Pennello) => void, poi?: (g: Pennello) => void): void {
  const { g } = c, m = g.getTransform(), { tela, g: h } = creaTela(g.canvas.width, g.canvas.height);
  h.setTransform(m);
  disegna(h);
  poi?.(h);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(tela, 0, 0); g.restore();
  tela.width = 0;
}

/** Un disegno passato nella trama del gesso: il colore resta solo dove la polvere ha preso. */
export function aGesso(c: Contesto, disegna: (g: Pennello) => void, trama = 0.62, forza = 0.78): void {
  aParte(c, disegna, (h) => { const p = h.createPattern(tramaGesso(), 'repeat'); if (!p) return; p.setTransform(new DOMMatrix([trama, 0, 0, trama, 0, 0])); h.globalCompositeOperation = 'destination-out'; h.shadowColor = 'transparent'; h.fillStyle = p; h.globalAlpha = forza; h.fillRect(-9000, -9000, 18000, 18000); });
}

/** Fa vedere un disegno a poco a poco lungo i suoi percorsi, come se la mano lo stesse facendo adesso. «quanto» va da 0 a 1. */
export function svela(c: Contesto, percorsi: readonly (readonly Punto[])[], larghezza: number, quanto: number, disegna: (c: Contesto) => void): void {
  if (quanto >= 1) { disegna(c); return; } if (quanto <= 0) return;
  const via = new Path2D(); let resta = 0; for (const p of percorsi) for (let i = 1; i < p.length; i++) resta += Math.hypot(p[i]!.x - p[i - 1]!.x, p[i]!.y - p[i - 1]!.y); resta *= quanto;
  for (const p of percorsi) { if (resta <= 0 || !p.length) break; via.moveTo(p[0]!.x, p[0]!.y); for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!, l = Math.hypot(b.x - a.x, b.y - a.y); if (l > resta) { const t = resta / l; via.lineTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); resta = 0; break; } via.lineTo(b.x, b.y); resta -= l; } }
  aParte(c, (h) => disegna({ ...c, g: h }), (h) => { h.globalCompositeOperation = 'destination-in'; h.globalAlpha = 1; h.shadowColor = 'transparent'; h.strokeStyle = '#000'; h.lineWidth = larghezza; h.lineCap = 'round'; h.lineJoin = 'round'; h.stroke(via); });
}
