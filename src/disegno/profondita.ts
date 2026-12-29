// Due piani da una foto sola: il soggetto ritagliato, e lo sfondo con il buco riempito. Spostandoli di poco uno rispetto all'altro la scena prende profondità.
import { creaTela, type Pennello, type Tela } from './tela.ts';

/**
 * Riempie i punti trasparenti con i colori che hanno intorno: si rimpicciolisce finché i buchi si chiudono, poi si torna indietro mettendo sotto la versione piccola.
 * Non inventa niente, ma si vede solo una striscia sottile intorno al soggetto: basta che il colore sia quello giusto.
 */
export function riempi(tela: Tela): void {
  const passi: Tela[] = [tela]; let w = tela.width, h = tela.height;
  while (Math.max(w, h) > 4) { w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2)); const { tela: t, g } = creaTela(w, h); g.imageSmoothingEnabled = true; g.drawImage(passi.at(-1)!, 0, 0, w, h); pieno(g, w, h); passi.push(t); }
  for (let i = passi.length - 2; i >= 0; i--) { const g = passi[i]!.getContext('2d') as Pennello; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-over'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(passi[i + 1]!, 0, 0, passi[i]!.width, passi[i]!.height); g.restore(); if (i) passi[i + 1]!.width = 0; }
  if (passi[1]) passi[1].width = 0;
}
/** Dove c'è almeno un poco di colore, il colore diventa pieno: rimpicciolendo ancora si allarga nel buco. */
function pieno(g: Pennello, w: number, h: number): void { const d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 3; i < p.length; i += 4) if (p[i]! > 24) p[i] = 255; else if (p[i]!) p[i] = 0; g.putImageData(d, 0, 0); }

/** Quanto si spostano i due piani, in frazioni della larghezza: il soggetto da una parte, lo sfondo appena dall'altra. */
export const SOGGETTO = 0.012, FONDO = 0.006, MARGINE = 1 + 2 * FONDO + 0.004;
export interface Piani { fondo: Tela; soggetto: Tela }
/**
 * «intera» è la foto già com'è nella scena, senza contorni né testi; «sagome» la sagoma dei soggetti, bianca su trasparente, della stessa misura.
 * La sagoma dello sfondo si allarga un poco: se no attorno al soggetto resterebbe un'ombra di lui.
 */
export function dividi(intera: Tela, sagome: Tela): Piani {
  const w = intera.width, h = intera.height, { tela: soggetto, g } = creaTela(w, h); g.drawImage(sagome, 0, 0, w, h); g.globalCompositeOperation = 'source-in'; g.drawImage(intera, 0, 0);
  const { tela: fondo, g: f } = creaTela(w, h); f.drawImage(intera, 0, 0); f.globalCompositeOperation = 'destination-out'; const r = Math.max(2, Math.round(Math.max(w, h) * 0.006)); for (let i = 0; i < 12; i++) f.drawImage(sagome, Math.cos((i / 12) * 6.283) * r, Math.sin((i / 12) * 6.283) * r, w, h);
  riempi(fondo); return { fondo, soggetto };
}
