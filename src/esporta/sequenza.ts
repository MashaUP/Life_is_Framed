// Più scene una dopo l'altra, con le loro transizioni. Lo usano l'anteprima a tutto schermo e il video.
import { disegnaPagina } from '../disegno/pagina.ts';
import { creaTela, type Fornitore, type Pennello, type Tela } from '../disegno/tela.ts';
import { contieni } from '../nucleo/geometria.ts';
import type { ElDialogo, Pagina } from '../nucleo/tipi.ts';

/** Durata dei passaggi tra una scena e l'altra, in secondi. */
export const PASSAGGIO = 0.9;

export interface Scena { pagina: Pagina; inizio: number; durata: number }

/** Quando una scena ha più battute da mostrare una per volta, dura almeno il tempo di leggerle. */
const battute = (p: Pagina): number => Math.max(1, ...p.elementi.filter((e): e is ElDialogo => e.tipo === 'dialogo' && e.visibile && e.attiva >= 0).map((e) => e.battute.length));

export function programma(pagine: readonly Pagina[]): { scene: Scena[]; durata: number } {
  let t = 0;
  const scene = pagine.map((pagina): Scena => { const durata = Math.max(0.5, pagina.durata) * battute(pagina), s = { pagina, inizio: t, durata }; t += durata; return s; });
  return { scene, durata: t };
}

export function scenaA(scene: readonly Scena[], t: number): number { let i = 0; while (i < scene.length - 1 && t >= scene[i + 1]!.inizio) i++; return i; }

/** La pagina com'è in un dato momento: le battute dei dialoghi avanzano da sole. */
export function istante(s: Scena, t: number): Pagina {
  const n = battute(s.pagina);
  if (n < 2) return s.pagina;
  const i = Math.min(n - 1, Math.max(0, Math.floor(((t - s.inizio) / s.durata) * n)));
  return { ...s.pagina, elementi: s.pagina.elementi.map((e) => (e.tipo === 'dialogo' && e.attiva >= 0 && e.battute.length > 1 ? { ...e, attiva: Math.min(i, e.battute.length - 1) } : e)) };
}

let foglio: Tela | null = null;

export function disegnaSequenza(g: Pennello, w: number, h: number, scene: readonly Scena[], t: number, risorse: Fornitore, o: { animato: boolean; finale: boolean; fondo?: string }): void {
  const i = scenaA(scene, t), s = scene[i]!, resto = s.inizio + s.durata - t, dopo = scene[i + 1], tr = s.pagina.transizione, passa = dopo && tr !== 'taglio' ? Math.min(PASSAGGIO, s.durata * 0.45, dopo.durata * 0.45) : 0;
  const una = (q: Pennello, x: Scena, quando: number): void => { const r = contieni(x.pagina.w, x.pagina.h, w, h); q.save(); q.translate(Math.round(r.x), Math.round(r.y)); disegnaPagina(q, istante(x, quando), { k: r.w / x.pagina.w, risorse, tempo: quando, animato: o.animato, finale: o.finale }); q.restore(); };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = o.fondo ?? '#05070f'; g.fillRect(0, 0, w, h);
  if (!passa || resto > passa) { una(g, s, t); g.restore(); return; }
  const p = 1 - resto / passa, liscio = p * p * (3 - 2 * p);
  if (tr === 'nero' || tr === 'bianco') { una(g, p < 0.5 ? s : dopo!, p < 0.5 ? t : dopo!.inizio); g.globalAlpha = 1 - Math.abs(p - 0.5) * 2; g.fillStyle = tr === 'nero' ? '#000000' : '#ffffff'; g.fillRect(0, 0, w, h); g.restore(); return; }
  if (!foglio || foglio.width !== w || foglio.height !== h) foglio = creaTela(w, h).tela;
  const q = foglio.getContext('2d')!;
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.fillStyle = o.fondo ?? '#05070f'; q.fillRect(0, 0, w, h); una(q, dopo!, dopo!.inizio);
  if (tr === 'scorri') { g.translate(-w * liscio, 0); una(g, s, t); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(foglio, w * (1 - liscio), 0); } else if (tr === 'riavvolgi') {
    // La scena si sfalda in scie azzurre mentre arriva la successiva
    una(g, s, t); g.globalAlpha = liscio; g.drawImage(foglio, 0, 0);
    const forza = Math.sin(p * Math.PI);
    for (let k = 1; k <= 5; k++) { g.globalAlpha = 0.17 * forza; g.globalCompositeOperation = 'screen'; const z = 1 + k * 0.02 * forza; g.drawImage(g.canvas, 0, 0, w, h, (w - w * z) / 2 - k * 7 * forza, (h - h * z) / 2, w * z, h * z); }
    g.globalCompositeOperation = 'color'; g.globalAlpha = 0.55 * forza; g.fillStyle = '#6f8dff'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  } else { una(g, s, t); g.globalAlpha = liscio; g.drawImage(foglio, 0, 0); }
  g.restore();
}
